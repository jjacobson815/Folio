"use client";

import { useEffect, useRef } from "react";
import type { AccretionWasmHandle } from "@/lib/demos/accretion/accretion-wasm";
import {
  clampZoom,
  composeButtonsMask,
  computeBaseCameraZoom,
  getTierPalette,
  normalizeInputVector,
  resolveTier1SpriteId,
  screenToWorld,
  type ButtonInputState,
  type SpriteSheetEntry,
  type StaticMatchMetadata,
  type Tier1SpriteId,
  type TierPalette,
  type Vec2,
} from "@/lib/demos/accretion/accretion-helpers";
import {
  ActiveFlags,
  Area1Stage,
  ArenaRuleset,
  BioVisual,
  BodyClass,
  HazardZoneKind,
  MatchOutcome,
  OrbitState,
  PhysEventKind,
  WallKind,
  createAttractorSnapshot,
  createBodySnapshot,
  createPhysEventSnapshot,
  createSnapshotHeader,
  createWallSnapshot,
  createZoneSnapshot,
  readAttractorInto,
  readBodyInto,
  readEventInto,
  readHeaderInto,
  readWallInto,
  readZoneInto,
  type SnapshotHeader,
} from "@/lib/demos/accretion/snapshot-reader";

export interface HudTelemetrySnapshot {
  tick: number;
  tierIndex: number;
  ruleset: number;
  outcome: number;
  stage: number;
  bioAnchorsRemaining: number;
  playerAlive: boolean;
  playerLevel: number;
  playerDraftOpen: boolean;
  draftChoices: [number, number, number];
  playerPendingDrafts: number;
  playerMassLog10: number;
  playerProgress: number;
  playerRespawnsLeft: number;
  playerConsumedCount: number;
  playerKills: number;
  cooldowns: [number, number, number, number];
  maxCooldowns: [number, number, number, number];
  playerActiveFlags: number;
  autopilotActive: boolean;
  attractorCount: number;
  bodyCount: number;
  simStepMs: number;
  sovereignIntegrity: number;
}

export interface AccretionCanvasProps {
  wasmHandle: AccretionWasmHandle;
  metadata: StaticMatchMetadata | null;
  matchEpoch: number;
  buttonPulseRef: React.MutableRefObject<ButtonInputState>;
  onPlayerTakeover: () => void;
  onHudUpdate: (hud: HudTelemetrySnapshot) => void;
}

interface LoadedSpriteSheet {
  meta: SpriteSheetEntry;
  image: HTMLImageElement;
  ready: boolean;
}

interface BurstParticle {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  life: number;
  maxLife: number;
  color: string;
}

interface TrailPoint {
  active: boolean;
  x: number;
  y: number;
  radius: number;
  age: number;
  color: string;
}

const FIXED_DT_SEC = 1 / 60;
const MAX_BURST_PARTICLES = 128;
const MAX_TRAIL_POINTS = 48;

function createBurstPool(): BurstParticle[] {
  const pool: BurstParticle[] = new Array(MAX_BURST_PARTICLES);
  for (let i = 0; i < MAX_BURST_PARTICLES; i++) {
    pool[i] = {
      active: false,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      radius: 2,
      life: 0,
      maxLife: 1,
      color: "#ffffff",
    };
  }
  return pool;
}

function createTrailPool(): TrailPoint[] {
  const pool: TrailPoint[] = new Array(MAX_TRAIL_POINTS);
  for (let i = 0; i < MAX_TRAIL_POINTS; i++) {
    pool[i] = { active: false, x: 0, y: 0, radius: 6, age: 1, color: "#2dd4bf" };
  }
  return pool;
}

function buildTerrainCacheCanvas(meta: StaticMatchMetadata | null): HTMLCanvasElement | null {
  if (!meta) return null;
  const grid = meta.elevationGrid;
  const stadium = meta.stadium;
  if (!grid && !stadium) return null;

  const size = 512;
  const offscreen = document.createElement("canvas");
  offscreen.width = size;
  offscreen.height = size;
  const ctx = offscreen.getContext("2d");
  if (!ctx) return null;

  const minX = grid?.minX ?? -(stadium?.halfExtents.x ?? 1400);
  const maxX = grid?.maxX ?? (stadium?.halfExtents.x ?? 1400);
  const minY = grid?.minY ?? -(stadium?.halfExtents.y ?? 1400);
  const maxY = grid?.maxY ?? (stadium?.halfExtents.y ?? 1400);
  const spanX = Math.max(1, maxX - minX);
  const spanY = Math.max(1, maxY - minY);

  if (grid && grid.cols > 0 && grid.rows > 0) {
    const cellW = size / grid.cols;
    const cellH = size / grid.rows;
    for (let r = 0; r < grid.rows; r++) {
      for (let c = 0; c < grid.cols; c++) {
        const idx = r * grid.cols + c;
        const isChasm = (grid.chasmMask[idx] ?? 0) !== 0;
        const h = grid.heights[idx] ?? 0;
        if (isChasm) {
          ctx.fillStyle = "rgba(2, 4, 12, 0.72)";
          ctx.fillRect(c * cellW, r * cellH, cellW + 0.6, cellH + 0.6);
        } else if (h > 0) {
          const alpha = Math.min(0.28, 0.06 + h * 0.055);
          ctx.fillStyle = `rgba(45, 212, 191, ${alpha.toFixed(3)})`;
          ctx.fillRect(c * cellW, r * cellH, cellW + 0.6, cellH + 0.6);
        }
      }
    }
  }

  if (stadium && stadium.bridges.length > 0) {
    for (let i = 0; i < stadium.bridges.length; i++) {
      const br = stadium.bridges[i]!;
      const sx = ((br.startX - minX) / spanX) * size;
      const sy = ((br.startY - minY) / spanY) * size;
      const cx = ((br.controlX - minX) / spanX) * size;
      const cy = ((br.controlY - minY) / spanY) * size;
      const ex = ((br.endX - minX) / spanX) * size;
      const ey = ((br.endY - minY) / spanY) * size;
      const pxWidth = Math.max(4, ((br.halfWidth * 2) / spanX) * size);

      ctx.save();
      ctx.lineCap = "round";
      ctx.strokeStyle = "rgba(13, 148, 136, 0.35)";
      ctx.lineWidth = pxWidth + 4;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.quadraticCurveTo(cx, cy, ex, ey);
      ctx.stroke();

      ctx.strokeStyle = "rgba(94, 234, 212, 0.45)";
      ctx.lineWidth = pxWidth * 0.65;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.quadraticCurveTo(cx, cy, ex, ey);
      ctx.stroke();
      ctx.restore();
    }
  }

  return offscreen;
}

export function AccretionCanvas({
  wasmHandle,
  metadata,
  matchEpoch,
  buttonPulseRef,
  onPlayerTakeover,
  onHudUpdate,
}: AccretionCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const metadataRef = useRef<StaticMatchMetadata | null>(metadata);
  const terrainCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const spritesRef = useRef<Partial<Record<Tier1SpriteId, LoadedSpriteSheet>>>({});
  const takeoverRef = useRef(onPlayerTakeover);
  const hudCallbackRef = useRef(onHudUpdate);

  useEffect(() => {
    takeoverRef.current = onPlayerTakeover;
    hudCallbackRef.current = onHudUpdate;
  }, [onPlayerTakeover, onHudUpdate]);

  useEffect(() => {
    metadataRef.current = metadata;
    terrainCanvasRef.current = buildTerrainCacheCanvas(metadata);
  }, [metadata, matchEpoch]);

  // Load Tier 1 sprite sheets once
  useEffect(() => {
    let cancelled = false;

    async function loadSprites() {
      try {
        const res = await fetch("/demos/accretion/sprites/sprites-manifest.json");
        if (!res.ok) return;
        const manifest = (await res.json()) as {
          basePath?: string;
          sprites?: SpriteSheetEntry[];
        };
        const basePath = manifest.basePath ?? "/demos/accretion/sprites/";
        for (const entry of manifest.sprites ?? []) {
          const img = new Image();
          img.decoding = "async";
          const sheet: LoadedSpriteSheet = { meta: entry, image: img, ready: false };
          spritesRef.current[entry.id] = sheet;
          img.onload = () => {
            if (!cancelled) sheet.ready = true;
          };
          img.src = `${basePath}${entry.file}`;
        }
      } catch {
        // Procedural fallback renders cleanly if sprite manifest fails
      }
    }

    void loadSprites();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const containerEl = containerRef.current;
    const canvasEl = canvasRef.current;
    if (!containerEl || !canvasEl) return;
    const ctx = canvasEl.getContext("2d", { alpha: false });
    if (!ctx) return;

    // Pre-allocated scratch structs (zero per-frame allocations)
    const header: SnapshotHeader = createSnapshotHeader();
    const attractor = createAttractorSnapshot();
    const body = createBodySnapshot();
    const wall = createWallSnapshot();
    const zone = createZoneSnapshot();
    const physEvent = createPhysEventSnapshot();
    const moveVec: Vec2 = { x: 0, y: 0 };
    const aimWorld: Vec2 = { x: 0, y: 0 };
    const aimDir: Vec2 = { x: 1, y: 0 };
    const burstPool = createBurstPool();
    const trailPool = createTrailPool();
    let burstCursor = 0;
    let trailCursor = 0;

    let camX = 0;
    let camY = 0;
    let camZoom = 1;
    let userZoomMultiplier = 1;
    let cameraInitialized = false;

    let viewW = Math.max(320, canvasEl.clientWidth);
    let viewH = Math.max(240, canvasEl.clientHeight);
    let dpr = Math.min(2, window.devicePixelRatio || 1);

    function syncCanvasSize() {
      if (!canvasEl) return;
      const rect = canvasEl.getBoundingClientRect();
      viewW = Math.max(320, Math.round(rect.width));
      viewH = Math.max(240, Math.round(rect.height));
      dpr = Math.min(2, window.devicePixelRatio || 1);
      const targetW = Math.round(viewW * dpr);
      const targetH = Math.round(viewH * dpr);
      if (canvasEl.width !== targetW || canvasEl.height !== targetH) {
        canvasEl.width = targetW;
        canvasEl.height = targetH;
      }
    }

    syncCanvasSize();
    let isPaused = false;
    let resizeRafId = 0;
    const resizeObserver = new ResizeObserver(() => {
      if (isPaused) return;
      if (resizeRafId === 0) {
        resizeRafId = window.requestAnimationFrame(() => {
          resizeRafId = 0;
          if (!isPaused) {
            syncCanvasSize();
          }
        });
      }
    });
    resizeObserver.observe(canvasEl);

    // Input state
    const keysDown = new Set<string>();
    let pointerDown = false;
    let pointerX = viewW * 0.5;
    let pointerY = viewH * 0.5;
    let pointerActive = false;

    function notifyTakeoverIfAutopilot() {
      if (header.autopilotActive) {
        takeoverRef.current();
      }
    }

    function updatePointerCoords(clientX: number, clientY: number) {
      if (!canvasEl) return;
      const rect = canvasEl.getBoundingClientRect();
      pointerX = clientX - rect.left;
      pointerY = clientY - rect.top;
      pointerActive = true;
    }

    const onPointerDown = (e: PointerEvent) => {
      if (e.button !== 0 && e.pointerType === "mouse") return;
      canvasEl.setPointerCapture?.(e.pointerId);
      pointerDown = true;
      updatePointerCoords(e.clientX, e.clientY);
      notifyTakeoverIfAutopilot();
    };

    const onPointerMove = (e: PointerEvent) => {
      updatePointerCoords(e.clientX, e.clientY);
    };

    const onPointerUp = (e: PointerEvent) => {
      pointerDown = false;
      try {
        canvasEl.releasePointerCapture?.(e.pointerId);
      } catch {
        // Ignore if not captured
      }
    };

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const factor = e.deltaY < 0 ? 1.1 : 0.91;
      userZoomMultiplier = clampZoom(userZoomMultiplier * factor);
    };

    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable)
      ) {
        return;
      }

      const code = e.code;
      const isControlKey =
        code === "KeyW" ||
        code === "KeyA" ||
        code === "KeyS" ||
        code === "KeyD" ||
        code === "ArrowUp" ||
        code === "ArrowDown" ||
        code === "ArrowLeft" ||
        code === "ArrowRight" ||
        code === "KeyQ" ||
        code === "KeyE" ||
        code === "KeyR" ||
        code === "Space" ||
        code === "Digit1" ||
        code === "Digit2" ||
        code === "Digit3";

      if (!isControlKey) return;
      if (code === "Space" || code.startsWith("Arrow")) {
        e.preventDefault();
      }

      keysDown.add(code);
      notifyTakeoverIfAutopilot();
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keysDown.delete(e.code);
    };

    const onBlur = () => {
      keysDown.clear();
      pointerDown = false;
    };

    canvasEl.addEventListener("pointerdown", onPointerDown);
    canvasEl.addEventListener("pointermove", onPointerMove);
    canvasEl.addEventListener("pointerup", onPointerUp);
    canvasEl.addEventListener("pointercancel", onPointerUp);
    canvasEl.addEventListener("wheel", onWheel, { passive: false });
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", onBlur);

    // Pooled particle emitters (zero allocations)
    function spawnBurst(x: number, y: number, color: string, count: number, speed: number, radius: number) {
      for (let i = 0; i < count; i++) {
        const slot = burstPool[burstCursor]!;
        burstCursor = (burstCursor + 1) % MAX_BURST_PARTICLES;
        const angle = (i / count) * Math.PI * 2 + (x + y) * 0.07;
        const mag = speed * (0.45 + ((i * 37) % 10) * 0.08);
        slot.active = true;
        slot.x = x;
        slot.y = y;
        slot.vx = Math.cos(angle) * mag;
        slot.vy = Math.sin(angle) * mag;
        slot.radius = radius;
        slot.life = 0;
        slot.maxLife = 0.35 + ((i * 19) % 7) * 0.05;
        slot.color = color;
      }
    }

    function pushTrail(x: number, y: number, radius: number, color: string) {
      const slot = trailPool[trailCursor]!;
      trailCursor = (trailCursor + 1) % MAX_TRAIL_POINTS;
      slot.active = true;
      slot.x = x;
      slot.y = y;
      slot.radius = radius;
      slot.age = 0;
      slot.color = color;
    }

    let accumulator = 0;
    let lastTimestamp = performance.now();
    let lastSimStepMs = 0;
    let lastHudPushTick = -999;
    let lastDraftOpen = false;
    let lastOutcome = -1;
    let lastTierIndex = -1;
    let lastAutopilot = true;
    let rafId = 0;

    function processEventsAndParticles(
      i32: Int32Array,
      f32: Float32Array,
      wordStart: number,
      palette: TierPalette,
    ) {
      for (let i = 0; i < header.eventCount; i++) {
        readEventInto(i32, f32, wordStart, i, physEvent);
        switch (physEvent.kind) {
          case PhysEventKind.Consumed:
            spawnBurst(physEvent.posX, physEvent.posY, palette.subColor, 4, 70, 2.4);
            break;
          case PhysEventKind.TidalShearCrit:
            spawnBurst(physEvent.posX, physEvent.posY, "#fde047", 8, 130, 3.2);
            break;
          case PhysEventKind.WallShattered:
            spawnBurst(physEvent.posX, physEvent.posY, palette.wallCrust, 10, 150, 3.6);
            break;
          case PhysEventKind.ArmorStripped:
          case PhysEventKind.BallisticHit:
            spawnBurst(physEvent.posX, physEvent.posY, palette.ballisticColor, 6, 110, 2.6);
            break;
          case PhysEventKind.GravityShift:
            spawnBurst(physEvent.posX, physEvent.posY, palette.playerRim, 14, 170, 4);
            break;
          default:
            spawnBurst(physEvent.posX, physEvent.posY, palette.tetherColor, 4, 65, 2.2);
            break;
        }
      }
    }

    function drawBackgroundAndGrid(
      c: CanvasRenderingContext2D,
      palette: TierPalette,
      extX: number,
      extY: number,
      tick: number,
    ) {
      const grad = c.createRadialGradient(
        viewW * 0.5,
        viewH * 0.5,
        24,
        viewW * 0.5,
        viewH * 0.5,
        Math.max(viewW, viewH) * 0.78,
      );
      grad.addColorStop(0, palette.bgInner);
      grad.addColorStop(1, palette.bgOuter);
      c.fillStyle = grad;
      c.fillRect(0, 0, viewW, viewH);

      // Subtle parallax ambient dots
      c.fillStyle = palette.ambientGlow;
      for (let i = 0; i < 24; i++) {
        const px = (((i * 211 + 53) % 1000) / 1000) * viewW - ((camX * 0.12) % viewW);
        const py = (((i * 389 + 97) % 1000) / 1000) * viewH - ((camY * 0.12) % viewH);
        const wx = ((px % viewW) + viewW) % viewW;
        const wy = ((py % viewH) + viewH) % viewH;
        const r = 1.2 + (i % 3) * 0.9;
        c.beginPath();
        c.arc(wx, wy, r, 0, Math.PI * 2);
        c.fill();
      }

      // World-space grid
      c.save();
      c.translate(viewW * 0.5, viewH * 0.5);
      c.scale(camZoom, camZoom);
      c.translate(-camX, -camY);

      // Draw pre-baked elevationGrid & bridges cache if present
      const terrainCache = terrainCanvasRef.current;
      if (terrainCache) {
        c.drawImage(terrainCache, -extX, -extY, extX * 2, extY * 2);
      }

      const step = extX > 1800 ? 250 : 175;
      c.strokeStyle = palette.gridColor;
      c.lineWidth = 1 / camZoom;
      c.beginPath();
      for (let gx = -extX; gx <= extX; gx += step) {
        c.moveTo(gx, -extY);
        c.lineTo(gx, extY);
      }
      for (let gy = -extY; gy <= extY; gy += step) {
        c.moveTo(-extX, gy);
        c.lineTo(extX, gy);
      }
      c.stroke();

      // Arena boundary perimeter
      c.strokeStyle = palette.gridAccent;
      c.lineWidth = 2.5 / camZoom;
      c.strokeRect(-extX, -extY, extX * 2, extY * 2);

      // Tier 5 Great Attractor central rift beacon or Campaign Rift portal
      const meta = metadataRef.current;
      if (header.ruleset === ArenaRuleset.CampaignStadium && meta?.stadium) {
        const rift = meta.stadium.riftCenter;
        const riftOpen = header.stage >= Area1Stage.RiftOpen;
        const pulse = 1 + Math.sin(tick * 0.08) * 0.12;
        c.save();
        c.translate(rift.x, rift.y);
        c.strokeStyle = riftOpen ? "#34d399" : "rgba(56, 189, 248, 0.35)";
        c.lineWidth = (riftOpen ? 4 : 2) / camZoom;
        c.beginPath();
        c.arc(0, 0, 72 * pulse, 0, Math.PI * 2);
        c.stroke();
        if (riftOpen) {
          const rg = c.createRadialGradient(0, 0, 8, 0, 0, 72);
          rg.addColorStop(0, "rgba(52, 211, 153, 0.55)");
          rg.addColorStop(1, "rgba(16, 185, 129, 0)");
          c.fillStyle = rg;
          c.beginPath();
          c.arc(0, 0, 72 * pulse, 0, Math.PI * 2);
          c.fill();
        }
        c.restore();
      }

      c.restore();
    }

    function drawZones(
      c: CanvasRenderingContext2D,
      i32: Int32Array,
      f32: Float32Array,
      wordStart: number,
      tick: number,
    ) {
      for (let i = 0; i < header.zoneCount; i++) {
        readZoneInto(i32, f32, wordStart, i, zone);
        if (!zone.active) continue;
        const r = Math.max(18, zone.radius);
        c.save();
        c.translate(zone.centerX, zone.centerY);
        switch (zone.kind) {
          case HazardZoneKind.VortexEddy: {
            c.strokeStyle = "rgba(56, 189, 248, 0.28)";
            c.lineWidth = 2;
            c.setLineDash([12, 10]);
            c.rotate(tick * 0.04);
            c.beginPath();
            c.arc(0, 0, r * 0.72, 0, Math.PI * 2);
            c.stroke();
            break;
          }
          case HazardZoneKind.SolarFlareSweep: {
            const sg = c.createRadialGradient(0, 0, 0, 0, 0, r);
            sg.addColorStop(0, "rgba(251, 146, 60, 0.24)");
            sg.addColorStop(1, "rgba(251, 146, 60, 0)");
            c.fillStyle = sg;
            c.beginPath();
            c.arc(0, 0, r, 0, Math.PI * 2);
            c.fill();
            break;
          }
          case HazardZoneKind.CrushingPressure: {
            c.fillStyle = "rgba(244, 63, 94, 0.09)";
            c.strokeStyle = "rgba(244, 63, 94, 0.28)";
            c.lineWidth = 2;
            c.beginPath();
            c.arc(0, 0, r, 0, Math.PI * 2);
            c.fill();
            c.stroke();
            break;
          }
          case HazardZoneKind.StealthPocket: {
            c.fillStyle = "rgba(167, 139, 250, 0.11)";
            c.beginPath();
            c.arc(0, 0, r, 0, Math.PI * 2);
            c.fill();
            break;
          }
          default: {
            // LinearCurrent flow arrows
            c.fillStyle = "rgba(45, 212, 191, 0.07)";
            c.beginPath();
            c.arc(0, 0, r, 0, Math.PI * 2);
            c.fill();
            const angle = Math.atan2(zone.dirY, zone.dirX);
            c.rotate(angle);
            c.strokeStyle = "rgba(94, 234, 212, 0.35)";
            c.lineWidth = 2;
            c.beginPath();
            c.moveTo(-r * 0.45, 0);
            c.lineTo(r * 0.45, 0);
            c.lineTo(r * 0.28, -r * 0.16);
            c.moveTo(r * 0.45, 0);
            c.lineTo(r * 0.28, r * 0.16);
            c.stroke();
            break;
          }
        }
        c.restore();
      }
    }

    function drawWalls(
      c: CanvasRenderingContext2D,
      i32: Int32Array,
      f32: Float32Array,
      wordStart: number,
      palette: TierPalette,
    ) {
      const eastSealIdx = metadataRef.current?.stadium?.eastSealWallIndex ?? -1;
      for (let i = 0; i < header.wallCount; i++) {
        readWallInto(i32, f32, wordStart, i, wall);
        if (wall.broken) continue;

        const isEastSeal = i === eastSealIdx;
        let stroke = palette.wallSolid;
        if (isEastSeal) {
          stroke = "#f59e0b";
        } else if (wall.kind === WallKind.DestructibleCrust) {
          stroke = palette.wallCrust;
        } else if (wall.kind === WallKind.SemiPermeableGate) {
          stroke = palette.wallGate;
        } else if (wall.kind === WallKind.ReflectiveCrystal) {
          stroke = palette.wallCrystal;
        }

        c.save();
        c.lineCap = "round";
        c.strokeStyle = stroke;
        c.lineWidth = Math.max(4, wall.thickness);
        if (wall.kind === WallKind.SemiPermeableGate) {
          c.setLineDash([12, 10]);
        }
        c.beginPath();
        c.moveTo(wall.startX, wall.startY);
        c.lineTo(wall.endX, wall.endY);
        c.stroke();

        // Highlight strain cracks on destructible crust
        if (wall.strainRatio > 0.05) {
          c.setLineDash([]);
          c.strokeStyle = `rgba(253, 224, 71, ${Math.min(0.9, wall.strainRatio).toFixed(2)})`;
          c.lineWidth = Math.max(2, wall.thickness * 0.4);
          c.beginPath();
          c.moveTo(wall.startX, wall.startY);
          c.lineTo(wall.endX, wall.endY);
          c.stroke();
        }
        c.restore();
      }
    }

    function drawBodies(
      c: CanvasRenderingContext2D,
      i32: Int32Array,
      f32: Float32Array,
      wordStart: number,
      palette: TierPalette,
      tick: number,
    ) {
      const sprites = spritesRef.current;
      const tier = header.tierIndex;

      for (let i = 0; i < header.bodyCount; i++) {
        readBodyInto(i32, f32, wordStart, i, body);

        const baseRadius = Math.max(3.2, Math.min(48, Math.cbrt(Math.max(0.05, body.mass)) * 5.2));
        const isOrbiting = body.orbitState === OrbitState.Orbiting;
        const isBallistic =
          body.orbitState === OrbitState.BallisticProjectile ||
          body.bodyClass === BodyClass.Ballistic;

        // Orbital trail line
        if (isOrbiting) {
          c.strokeStyle = "rgba(255, 255, 255, 0.22)";
          c.lineWidth = 1.4;
          c.beginPath();
          c.moveTo(body.posX, body.posY);
          c.lineTo(body.posX - body.velX * 0.055, body.posY - body.velY * 0.055);
          c.stroke();
        }

        // Ballistic projectile (Kinetic Rail)
        if (isBallistic) {
          c.save();
          c.strokeStyle = palette.ballisticColor;
          c.lineWidth = Math.max(3, baseRadius * 0.55);
          c.beginPath();
          c.moveTo(body.posX, body.posY);
          c.lineTo(body.posX - body.velX * 0.07, body.posY - body.velY * 0.07);
          c.stroke();
          c.fillStyle = "#ffffff";
          c.beginPath();
          c.arc(body.posX, body.posY, Math.max(3, baseRadius * 0.45), 0, Math.PI * 2);
          c.fill();
          c.restore();
          continue;
        }

        // Tier 1 sprites for matching creature visual types
        const spriteId = resolveTier1SpriteId(tier, body.visualType, body.bodyClass);
        const sheet = spriteId ? sprites[spriteId] : undefined;
        if (sheet && sheet.ready) {
          const frame =
            sheet.meta.frameCount > 1
              ? (Math.floor(tick / 6) + (body.entityId % sheet.meta.frameCount)) %
                sheet.meta.frameCount
              : 0;
          const col = frame % sheet.meta.cols;
          const row = Math.floor(frame / sheet.meta.cols);
          const drawSize = baseRadius * 2.8;
          const angle =
            body.velX * body.velX + body.velY * body.velY > 4
              ? Math.atan2(body.velY, body.velX)
              : (body.entityId % 628) * 0.01;

          c.save();
          c.translate(body.posX, body.posY);
          c.rotate(angle);
          c.drawImage(
            sheet.image,
            col * sheet.meta.frameWidth,
            row * sheet.meta.frameHeight,
            sheet.meta.frameWidth,
            sheet.meta.frameHeight,
            -drawSize * 0.5,
            -drawSize * 0.5,
            drawSize,
            drawSize,
          );
          c.restore();
          continue;
        }

        // Campaign Stadium Bio-Anchor (BioticGenerator) or Apex Boss rendering
        if (body.visualType === BioVisual.BioticGenerator) {
          const pulse = 1 + Math.sin(tick * 0.1 + body.entityId) * 0.1;
          c.save();
          c.translate(body.posX, body.posY);
          c.strokeStyle = "#34d399";
          c.fillStyle = "rgba(16, 185, 129, 0.25)";
          c.lineWidth = 2.5;
          c.beginPath();
          c.arc(0, 0, baseRadius * 1.45 * pulse, 0, Math.PI * 2);
          c.fill();
          c.stroke();
          c.fillStyle = "#a7f3d0";
          c.beginPath();
          c.arc(0, 0, baseRadius * 0.55, 0, Math.PI * 2);
          c.fill();
          c.restore();
          continue;
        }

        if (body.bodyClass === BodyClass.Apex) {
          c.save();
          c.translate(body.posX, body.posY);
          const bossR = Math.max(22, baseRadius * 1.35);
          const ag = c.createRadialGradient(0, 0, bossR * 0.2, 0, 0, bossR * 1.6);
          ag.addColorStop(0, palette.apexColor);
          ag.addColorStop(1, "rgba(244, 63, 94, 0)");
          c.fillStyle = ag;
          c.beginPath();
          c.arc(0, 0, bossR * 1.6, 0, Math.PI * 2);
          c.fill();

          c.fillStyle = "#1f0812";
          c.strokeStyle = palette.apexColor;
          c.lineWidth = 3.5;
          c.beginPath();
          c.arc(0, 0, bossR, 0, Math.PI * 2);
          c.fill();
          c.stroke();

          // Armor plates ring
          if (body.armorPlates > 0) {
            c.strokeStyle = "#fde047";
            c.lineWidth = 3;
            for (let p = 0; p < body.armorPlates; p++) {
              const a0 = tick * 0.03 + (p / body.armorPlates) * Math.PI * 2;
              c.beginPath();
              c.arc(0, 0, bossR + 7, a0, a0 + 0.55);
              c.stroke();
            }
          }
          c.restore();
          continue;
        }

        // Standard procedural body by class
        let fill = palette.subColor;
        if (body.bodyClass === BodyClass.Tethered) fill = palette.tetherColor;
        else if (body.bodyClass === BodyClass.Hazard) fill = palette.hazardColor;
        else if (body.bodyClass === BodyClass.Debris) fill = palette.debrisColor;

        c.fillStyle = fill;
        c.beginPath();
        c.arc(body.posX, body.posY, baseRadius, 0, Math.PI * 2);
        c.fill();

        if (body.armorPlates > 0) {
          c.strokeStyle = "#fde047";
          c.lineWidth = 1.6;
          c.beginPath();
          c.arc(body.posX, body.posY, baseRadius + 2.5, 0, Math.PI * 2);
          c.stroke();
        }
      }
    }

    function drawAttractors(
      c: CanvasRenderingContext2D,
      i32: Int32Array,
      f32: Float32Array,
      wordStart: number,
      palette: TierPalette,
      tick: number,
    ) {
      for (let i = 0; i < header.attractorCount; i++) {
        readAttractorInto(i32, f32, wordStart, i, attractor);
        if (!attractor.alive) continue;

        const isPlayer = !attractor.isRival;
        const rim = isPlayer ? palette.playerRim : palette.rivalRim;
        const hr = Math.max(10, attractor.horizonRadius);
        const ir = Math.max(hr * 2.2, attractor.influenceRadius);

        c.save();
        c.translate(attractor.posX, attractor.posY);

        // Gravitational influence ring
        c.strokeStyle = isPlayer ? "rgba(255, 255, 255, 0.14)" : "rgba(251, 113, 133, 0.12)";
        c.lineWidth = 1.25 / camZoom;
        c.setLineDash([6, 8]);
        c.beginPath();
        c.arc(0, 0, ir, 0, Math.PI * 2);
        c.stroke();
        c.setLineDash([]);

        // Gravitational lensing outer halo
        const halo = c.createRadialGradient(0, 0, hr * 0.7, 0, 0, hr * 2.35);
        halo.addColorStop(0, rim);
        halo.addColorStop(0.42, isPlayer ? palette.ambientGlow : "rgba(244, 63, 94, 0.18)");
        halo.addColorStop(1, "rgba(0, 0, 0, 0)");
        c.fillStyle = halo;
        c.beginPath();
        c.arc(0, 0, hr * 2.35, 0, Math.PI * 2);
        c.fill();

        // Accretion spin arcs
        const spinAngle = tick * (0.04 + Math.min(0.18, Math.abs(attractor.spin) * 0.02));
        c.save();
        c.rotate(spinAngle);
        c.strokeStyle = rim;
        c.lineWidth = Math.max(2, hr * 0.16);
        for (let arm = 0; arm < 3; arm++) {
          const a0 = (arm * Math.PI * 2) / 3;
          c.beginPath();
          c.arc(0, 0, hr * 1.32, a0, a0 + 1.15);
          c.stroke();
        }
        c.restore();

        // Active skill VFX
        if ((attractor.activeFlags & (ActiveFlags.Surge | ActiveFlags.AtpSurge)) !== 0) {
          const pulseR = hr * (2.1 + ((tick % 18) / 18) * 1.4);
          c.strokeStyle = "#fde047";
          c.lineWidth = 2.6;
          c.beginPath();
          c.arc(0, 0, pulseR, 0, Math.PI * 2);
          c.stroke();
        }

        if ((attractor.activeFlags & (ActiveFlags.PhaseParry | ActiveFlags.Invuln)) !== 0) {
          c.strokeStyle = "#38bdf8";
          c.lineWidth = 3;
          c.beginPath();
          c.arc(0, 0, hr * 1.62, 0, Math.PI * 2);
          c.stroke();
        }

        // Quasar Lance beam for player when Jet flag active
        if (isPlayer && (attractor.activeFlags & ActiveFlags.Jet) !== 0) {
          const lx = header.playerLanceDirX;
          const ly = header.playerLanceDirY;
          const len = Math.max(180, ir * 2.4);
          c.save();
          c.strokeStyle = "rgba(253, 224, 71, 0.85)";
          c.lineWidth = Math.max(6, hr * 0.48);
          c.beginPath();
          c.moveTo(0, 0);
          c.lineTo(lx * len, ly * len);
          c.stroke();
          c.strokeStyle = "#ffffff";
          c.lineWidth = Math.max(2, hr * 0.18);
          c.beginPath();
          c.moveTo(0, 0);
          c.lineTo(lx * len, ly * len);
          c.stroke();
          c.restore();
        }

        // Event horizon core
        c.fillStyle = palette.playerCore;
        c.strokeStyle = rim;
        c.lineWidth = 2.4;
        c.beginPath();
        c.arc(0, 0, hr, 0, Math.PI * 2);
        c.fill();
        c.stroke();

        // Tier progress arc on player core
        if (isPlayer && attractor.progress > 0) {
          c.strokeStyle = "#ffffff";
          c.lineWidth = 2.2;
          c.beginPath();
          c.arc(
            0,
            0,
            hr * 0.72,
            -Math.PI * 0.5,
            -Math.PI * 0.5 + Math.min(1, attractor.progress) * Math.PI * 2,
          );
          c.stroke();
        }

        c.restore();

        if (isPlayer && (attractor.activeFlags & ActiveFlags.Dash) !== 0) {
          pushTrail(attractor.posX, attractor.posY, hr * 0.85, rim);
        }
      }
    }

    function drawTrailsAndParticles(c: CanvasRenderingContext2D, dt: number) {
      for (let i = 0; i < MAX_TRAIL_POINTS; i++) {
        const pt = trailPool[i]!;
        if (!pt.active) continue;
        pt.age += dt * 3.5;
        if (pt.age >= 1) {
          pt.active = false;
          continue;
        }
        c.globalAlpha = (1 - pt.age) * 0.38;
        c.fillStyle = pt.color;
        c.beginPath();
        c.arc(pt.x, pt.y, pt.radius * (1 - pt.age * 0.4), 0, Math.PI * 2);
        c.fill();
      }
      c.globalAlpha = 1;

      for (let i = 0; i < MAX_BURST_PARTICLES; i++) {
        const p = burstPool[i]!;
        if (!p.active) continue;
        p.life += dt;
        if (p.life >= p.maxLife) {
          p.active = false;
          continue;
        }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= 0.94;
        p.vy *= 0.94;
        const alpha = 1 - p.life / p.maxLife;
        c.globalAlpha = alpha;
        c.fillStyle = p.color;
        c.beginPath();
        c.arc(p.x, p.y, p.radius * (0.5 + 0.5 * alpha), 0, Math.PI * 2);
        c.fill();
      }
      c.globalAlpha = 1;
    }

    const tickFrame = (now: number) => {
      rafId = 0;
      if (isPaused) return;
      const rawDt = (now - lastTimestamp) / 1000;
      lastTimestamp = now;
      const clampedDt = Math.min(0.1, Math.max(0, rawDt));
      accumulator += clampedDt;

      // Read player input & push to WASM
      let kx = 0;
      let ky = 0;
      if (keysDown.has("KeyA") || keysDown.has("ArrowLeft")) kx -= 1;
      if (keysDown.has("KeyD") || keysDown.has("ArrowRight")) kx += 1;
      if (keysDown.has("KeyW") || keysDown.has("ArrowUp")) ky -= 1;
      if (keysDown.has("KeyS") || keysDown.has("ArrowDown")) ky += 1;

      if (kx !== 0 || ky !== 0) {
        normalizeInputVector(kx, ky, true, moveVec);
      } else if (pointerDown) {
        screenToWorld(pointerX, pointerY, camX, camY, camZoom, viewW, viewH, aimWorld);
        normalizeInputVector(aimWorld.x - camX, aimWorld.y - camY, true, moveVec);
      } else {
        moveVec.x = 0;
        moveVec.y = 0;
      }

      if (pointerActive) {
        screenToWorld(pointerX, pointerY, camX, camY, camZoom, viewW, viewH, aimWorld);
        normalizeInputVector(aimWorld.x - camX, aimWorld.y - camY, true, aimDir);
      } else if (moveVec.x !== 0 || moveVec.y !== 0) {
        aimDir.x = moveVec.x;
        aimDir.y = moveVec.y;
      }

      const pulse = buttonPulseRef.current;
      const buttons = composeButtonsMask({
        mobility: keysDown.has("KeyQ") || Boolean(pulse.mobility),
        primary: keysDown.has("KeyW") || Boolean(pulse.primary),
        offensive: keysDown.has("KeyE") || Boolean(pulse.offensive),
        ultimate: keysDown.has("KeyR") || Boolean(pulse.ultimate),
        draft1: keysDown.has("Digit1") || Boolean(pulse.draft1),
        draft2: keysDown.has("Digit2") || Boolean(pulse.draft2),
        draft3: keysDown.has("Digit3") || Boolean(pulse.draft3),
        lash: keysDown.has("Space") || Boolean(pulse.lash),
      });

      // Clear one-shot UI button pulses after latching into WASM
      pulse.mobility = false;
      pulse.primary = false;
      pulse.offensive = false;
      pulse.ultimate = false;
      pulse.draft1 = false;
      pulse.draft2 = false;
      pulse.draft3 = false;
      pulse.lash = false;

      wasmHandle.setInput(moveVec.x, moveVec.y, aimDir.x, aimDir.y, buttons);

      const ticksToRun = Math.min(4, Math.floor(accumulator / FIXED_DT_SEC));
      if (ticksToRun > 0) {
        accumulator -= ticksToRun * FIXED_DT_SEC;
        lastSimStepMs = wasmHandle.step(ticksToRun);
      }

      const views = wasmHandle.writeAndGetSnapshotViews();
      readHeaderInto(views.i32, views.f32, views.wordStart, header);
      const palette = getTierPalette(header.tierIndex);

      if (ticksToRun > 0 && header.eventCount > 0) {
        processEventsAndParticles(views.i32, views.f32, views.wordStart, palette);
      }

      // Track player attractor (id=0 or first non-rival)
      let targetX = camX;
      let targetY = camY;
      let playerHorizon = 18;
      for (let i = 0; i < header.attractorCount; i++) {
        readAttractorInto(views.i32, views.f32, views.wordStart, i, attractor);
        if (!attractor.isRival) {
          targetX = attractor.posX;
          targetY = attractor.posY;
          playerHorizon = attractor.horizonRadius;
          break;
        }
      }

      const desiredZoom = computeBaseCameraZoom(
        viewW,
        viewH,
        playerHorizon,
        header.worldExtentX,
        userZoomMultiplier,
      );

      if (!cameraInitialized) {
        camX = targetX;
        camY = targetY;
        camZoom = desiredZoom;
        cameraInitialized = true;
      } else {
        const lerpAlpha = 1 - Math.exp(-clampedDt * 9);
        camX += (targetX - camX) * lerpAlpha;
        camY += (targetY - camY) * lerpAlpha;
        camZoom += (desiredZoom - camZoom) * (1 - Math.exp(-clampedDt * 5));
      }

      // Render High-DPI Canvas 2D frame
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      drawBackgroundAndGrid(ctx, palette, header.worldExtentX, header.worldExtentY, header.tick);

      ctx.save();
      ctx.translate(viewW * 0.5, viewH * 0.5);
      ctx.scale(camZoom, camZoom);
      ctx.translate(-camX, -camY);

      drawZones(ctx, views.i32, views.f32, views.wordStart, header.tick);
      drawWalls(ctx, views.i32, views.f32, views.wordStart, palette);
      drawTrailsAndParticles(ctx, clampedDt);
      drawBodies(ctx, views.i32, views.f32, views.wordStart, palette, header.tick);
      drawAttractors(ctx, views.i32, views.f32, views.wordStart, palette, header.tick);

      ctx.restore();

      // Throttled HUD updates (plus immediate push on state transitions)
      const stateTransition =
        header.playerDraftOpen !== lastDraftOpen ||
        header.outcome !== lastOutcome ||
        header.tierIndex !== lastTierIndex ||
        header.autopilotActive !== lastAutopilot ||
        header.outcome !== MatchOutcome.Ongoing;

      if (stateTransition || header.tick - lastHudPushTick >= 6) {
        lastHudPushTick = header.tick;
        lastDraftOpen = header.playerDraftOpen;
        lastOutcome = header.outcome;
        lastTierIndex = header.tierIndex;
        lastAutopilot = header.autopilotActive;

        hudCallbackRef.current({
          tick: header.tick,
          tierIndex: header.tierIndex,
          ruleset: header.ruleset,
          outcome: header.outcome,
          stage: header.stage,
          bioAnchorsRemaining: header.bioAnchorsRemaining,
          playerAlive: header.playerAlive,
          playerLevel: header.playerLevel,
          playerDraftOpen: header.playerDraftOpen,
          draftChoices: [header.draftChoice0, header.draftChoice1, header.draftChoice2],
          playerPendingDrafts: header.playerPendingDrafts,
          playerMassLog10: header.playerMassLog10,
          playerProgress: header.playerProgress,
          playerRespawnsLeft: header.playerRespawnsLeft,
          playerConsumedCount: header.playerConsumedCount,
          playerKills: header.playerKills,
          cooldowns: [
            header.playerCooldown0,
            header.playerCooldown1,
            header.playerCooldown2,
            header.playerCooldown3,
          ],
          maxCooldowns: [
            header.playerMaxCooldown0,
            header.playerMaxCooldown1,
            header.playerMaxCooldown2,
            header.playerMaxCooldown3,
          ],
          playerActiveFlags: header.playerActiveFlags,
          autopilotActive: header.autopilotActive,
          attractorCount: header.attractorCount,
          bodyCount: header.bodyCount,
          simStepMs: lastSimStepMs,
          sovereignIntegrity: header.sovereignIntegrity,
        });
      }

      if (!isPaused) {
        rafId = window.requestAnimationFrame(tickFrame);
      }
    };

    const pauseLoop = () => {
      if (isPaused) return;
      isPaused = true;
      if (rafId !== 0) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
    };

    const resumeLoop = () => {
      if (!isPaused) return;
      isPaused = false;
      // Reset timing baseline and residual accumulator so resuming never causes
      // a large frame-delta spike or multi-tick catch-up burst.
      lastTimestamp = performance.now();
      accumulator = 0;
      syncCanvasSize();
      if (rafId === 0) {
        rafId = window.requestAnimationFrame(tickFrame);
      }
    };

    interface ContentVisibilityAutoStateChangeEventLike extends Event {
      readonly skipped: boolean;
    }

    const supportsContentVisibility =
      typeof document !== "undefined" &&
      "contentVisibility" in document.documentElement.style &&
      ("oncontentvisibilityautostatechange" in containerEl ||
        "ContentVisibilityAutoStateChangeEvent" in window);

    const onContentVisibilityChange = (event: Event) => {
      const skipped = (event as ContentVisibilityAutoStateChangeEventLike).skipped;
      if (skipped) {
        pauseLoop();
      } else {
        resumeLoop();
      }
    };

    let intersectionObserver: IntersectionObserver | null = null;

    if (supportsContentVisibility) {
      // Attach directly to the content-visibility container because the event may not bubble.
      containerEl.addEventListener("contentvisibilityautostatechange", onContentVisibilityChange);
    } else if (typeof IntersectionObserver !== "undefined") {
      intersectionObserver = new IntersectionObserver(
        (entries) => {
          const entry = entries[entries.length - 1];
          if (!entry) return;
          if (entry.isIntersecting) {
            resumeLoop();
          } else {
            pauseLoop();
          }
        },
        { rootMargin: "200px" },
      );
      intersectionObserver.observe(containerEl);
    }

    rafId = window.requestAnimationFrame(tickFrame);

    return () => {
      pauseLoop();
      if (resizeRafId !== 0) {
        window.cancelAnimationFrame(resizeRafId);
      }
      resizeObserver.disconnect();
      if (supportsContentVisibility) {
        containerEl.removeEventListener(
          "contentvisibilityautostatechange",
          onContentVisibilityChange,
        );
      }
      intersectionObserver?.disconnect();
      canvasEl.removeEventListener("pointerdown", onPointerDown);
      canvasEl.removeEventListener("pointermove", onPointerMove);
      canvasEl.removeEventListener("pointerup", onPointerUp);
      canvasEl.removeEventListener("pointercancel", onPointerUp);
      canvasEl.removeEventListener("wheel", onWheel);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onBlur);
    };
  }, [wasmHandle, buttonPulseRef, matchEpoch]);

  return (
    <div
      ref={containerRef}
      className="h-full w-full"
      style={{
        contentVisibility: "auto",
        containIntrinsicSize: "auto none auto 480px",
      }}
    >
      <canvas
        ref={canvasRef}
        role="img"
        aria-label="Accretion 60 Hz deterministic simulation canvas"
        className="block h-full w-full touch-none select-none cursor-crosshair"
      />
    </div>
  );
}
