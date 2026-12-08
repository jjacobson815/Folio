import {
  ArenaRuleset,
  BioVisual,
  BodyClass,
  InputButtons,
  MatchOutcome,
  Area1Stage,
} from "./snapshot-reader";

export interface Vec2 {
  x: number;
  y: number;
}

export interface ButtonInputState {
  mobility?: boolean;
  primary?: boolean;
  offensive?: boolean;
  ultimate?: boolean;
  draft1?: boolean;
  draft2?: boolean;
  draft3?: boolean;
  lash?: boolean;
}

export interface TierPalette {
  tierIndex: number;
  name: string;
  subtitle: string;
  bgInner: string;
  bgOuter: string;
  gridColor: string;
  gridAccent: string;
  ambientGlow: string;
  subColor: string;
  tetherColor: string;
  hazardColor: string;
  apexColor: string;
  debrisColor: string;
  ballisticColor: string;
  wallSolid: string;
  wallCrust: string;
  wallGate: string;
  wallCrystal: string;
  playerCore: string;
  playerRim: string;
  rivalRim: string;
}

export interface TierMeta {
  index: number;
  name: string;
  apexName: string;
  floorLog10Mass: number;
  decadesPerTier: number;
  worldExtent: number;
  hasGraceRespawn: boolean;
}

export interface ArchetypeMeta {
  id: number;
  name: string;
  startAttrs: number[];
}

export interface SkillMeta {
  slot: number;
  id: number;
  name: string;
  baseCooldownTicks: number;
  campaignBaseCooldownTicks: number;
}

export interface MutationMeta {
  id: number;
  name: string;
  tag: number;
  tagName: string;
}

export interface StadiumAnchorMeta {
  entityId: number;
  x: number;
  y: number;
}

export interface StadiumBridgeMeta {
  startX: number;
  startY: number;
  controlX: number;
  controlY: number;
  endX: number;
  endY: number;
  halfWidth: number;
}

export interface StadiumMeta {
  halfExtents: { x: number; y: number };
  playerSpawn: { x: number; y: number };
  riftCenter: { x: number; y: number };
  eastSealWallIndex: number;
  bossEntityId: number;
  anchors: StadiumAnchorMeta[];
  bridges: StadiumBridgeMeta[];
}

export interface ElevationGridMeta {
  cols: number;
  rows: number;
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  heights: number[];
  chasmMask: number[];
}

export interface StaticMatchMetadata {
  abiVersion: number;
  worldSeed: string;
  ruleset: number;
  tickRateHz: number;
  tiers: TierMeta[];
  archetypes: ArchetypeMeta[];
  skills: SkillMeta[];
  mutations: MutationMeta[];
  stadium: StadiumMeta | null;
  elevationGrid: ElevationGridMeta | null;
}

export type Tier1SpriteId = "amoeba" | "ciliate" | "crystal_shards" | "rotifer";

export interface SpriteSheetEntry {
  id: Tier1SpriteId;
  file: string;
  width: number;
  height: number;
  cols: number;
  rows: number;
  frameCount: number;
  frameWidth: number;
  frameHeight: number;
}

export const DEFAULT_WORLD_SEED = 133742;
export const MIN_ZOOM = 0.35;
export const MAX_ZOOM = 3.2;

export const TIER_PALETTES: Record<number, TierPalette> = {
  1: {
    tierIndex: 1,
    name: "Microscopic Cellular Matrix",
    subtitle: "Bioluminescent Cytoplasm",
    bgInner: "#071b24",
    bgOuter: "#030a10",
    gridColor: "rgba(56, 224, 184, 0.08)",
    gridAccent: "rgba(56, 224, 184, 0.2)",
    ambientGlow: "rgba(45, 212, 191, 0.16)",
    subColor: "#4ade80",
    tetherColor: "#2dd4bf",
    hazardColor: "#fb7185",
    apexColor: "#f43f5e",
    debrisColor: "#94a3b8",
    ballisticColor: "#fde047",
    wallSolid: "#164e63",
    wallCrust: "#0d9488",
    wallGate: "#38bdf8",
    wallCrystal: "#a855f7",
    playerCore: "#04080f",
    playerRim: "#2dd4bf",
    rivalRim: "#fb7185",
  },
  2: {
    tierIndex: 2,
    name: "Abyssal Biosphere",
    subtitle: "Hadal Trench & Vent Plumes",
    bgInner: "#081736",
    bgOuter: "#020612",
    gridColor: "rgba(56, 189, 248, 0.08)",
    gridAccent: "rgba(14, 165, 233, 0.22)",
    ambientGlow: "rgba(14, 165, 233, 0.18)",
    subColor: "#38bdf8",
    tetherColor: "#818cf8",
    hazardColor: "#f97316",
    apexColor: "#ef4444",
    debrisColor: "#64748b",
    ballisticColor: "#fbbf24",
    wallSolid: "#1e3a8a",
    wallCrust: "#0284c7",
    wallGate: "#22d3ee",
    wallCrystal: "#c084fc",
    playerCore: "#02050d",
    playerRim: "#38bdf8",
    rivalRim: "#f97316",
  },
  3: {
    tierIndex: 3,
    name: "Terrestrial & Orbital Grid",
    subtitle: "Kessler Belt & Aegis Bastion",
    bgInner: "#12182b",
    bgOuter: "#060812",
    gridColor: "rgba(148, 163, 184, 0.1)",
    gridAccent: "rgba(96, 165, 250, 0.24)",
    ambientGlow: "rgba(96, 165, 250, 0.16)",
    subColor: "#60a5fa",
    tetherColor: "#93c5fd",
    hazardColor: "#f43f5e",
    apexColor: "#e11d48",
    debrisColor: "#cbd5e1",
    ballisticColor: "#fde047",
    wallSolid: "#334155",
    wallCrust: "#475569",
    wallGate: "#38bdf8",
    wallCrystal: "#a78bfa",
    playerCore: "#05070e",
    playerRim: "#60a5fa",
    rivalRim: "#f43f5e",
  },
  4: {
    tierIndex: 4,
    name: "Planetary & Stellar System",
    subtitle: "Solar Corona & Accretion Belt",
    bgInner: "#26120c",
    bgOuter: "#0b0406",
    gridColor: "rgba(251, 146, 60, 0.09)",
    gridAccent: "rgba(251, 191, 36, 0.22)",
    ambientGlow: "rgba(245, 158, 11, 0.2)",
    subColor: "#fbbf24",
    tetherColor: "#fb923c",
    hazardColor: "#ef4444",
    apexColor: "#f43f5e",
    debrisColor: "#d6d3d1",
    ballisticColor: "#fef08a",
    wallSolid: "#78350f",
    wallCrust: "#b45309",
    wallGate: "#fbbf24",
    wallCrystal: "#f472b6",
    playerCore: "#080305",
    playerRim: "#fbbf24",
    rivalRim: "#fb7185",
  },
  5: {
    tierIndex: 5,
    name: "Galactic Endgame",
    subtitle: "Great Attractor Singularity",
    bgInner: "#1a0b2e",
    bgOuter: "#05020b",
    gridColor: "rgba(192, 132, 252, 0.09)",
    gridAccent: "rgba(232, 121, 249, 0.24)",
    ambientGlow: "rgba(168, 85, 247, 0.22)",
    subColor: "#c084fc",
    tetherColor: "#e879f9",
    hazardColor: "#fb7185",
    apexColor: "#f43f5e",
    debrisColor: "#a78bfa",
    ballisticColor: "#67e8f9",
    wallSolid: "#4c1d95",
    wallCrust: "#7e22ce",
    wallGate: "#22d3ee",
    wallCrystal: "#f472b6",
    playerCore: "#040108",
    playerRim: "#c084fc",
    rivalRim: "#22d3ee",
  },
};

export const ARCHETYPE_SUMMARY: Array<{ id: number; name: string; tag: string; blurb: string }> = [
  { id: 0, name: "Schwarzschild Maw", tag: "Heavy Pull", blurb: "Deep gravity well & crushing horizon." },
  { id: 1, name: "Kerr Vortex", tag: "High Spin", blurb: "Rapid frame-dragging & orbital shear." },
  { id: 2, name: "Quasar Engine", tag: "Jet Lance", blurb: "High-velocity ballistic ejection & lances." },
];

export const SKILL_KEY_LABELS = ["Q", "W", "E", "R"] as const;

export const DEFAULT_SKILL_NAMES = [
  "Singularity Blink",
  "Implosion Pulse",
  "Kinetic Rail",
  "Quasar Lance",
] as const;

/**
 * Normalizes a 2D input vector. When `clampToUnit` is true (default),
 * vectors shorter than 1 keep their proportional analog magnitude;
 * when `forceUnit` is true, non-zero vectors are normalized to length 1.
 */
export function normalizeInputVector(
  dx: number,
  dy: number,
  forceUnit = false,
  out?: Vec2,
): Vec2 {
  const target = out ?? { x: 0, y: 0 };
  if (!Number.isFinite(dx) || !Number.isFinite(dy)) {
    target.x = 0;
    target.y = 0;
    return target;
  }
  const lenSq = dx * dx + dy * dy;
  if (lenSq <= 1e-8) {
    target.x = 0;
    target.y = 0;
    return target;
  }
  const len = Math.sqrt(lenSq);
  if (forceUnit || len > 1) {
    target.x = dx / len;
    target.y = dy / len;
  } else {
    target.x = dx;
    target.y = dy;
  }
  return target;
}

/**
 * Builds the 8-bit `InputButtons` mask expected by `WebSimBridge.SetInput`.
 */
export function composeButtonsMask(state: ButtonInputState): number {
  let mask = 0;
  if (state.mobility) mask |= InputButtons.BtnMobility;
  if (state.primary) mask |= InputButtons.BtnPrimary;
  if (state.offensive) mask |= InputButtons.BtnOffensive;
  if (state.ultimate) mask |= InputButtons.BtnUltimate;
  if (state.draft1) mask |= InputButtons.BtnDraft1;
  if (state.draft2) mask |= InputButtons.BtnDraft2;
  if (state.draft3) mask |= InputButtons.BtnDraft3;
  if (state.lash) mask |= InputButtons.BtnLash;
  return mask;
}

export function clampZoom(zoom: number): number {
  if (!Number.isFinite(zoom)) return 1;
  return Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, zoom));
}

export function computeBaseCameraZoom(
  viewWidth: number,
  viewHeight: number,
  horizonRadius: number,
  worldExtentX: number,
  userZoomMultiplier = 1,
): number {
  const minDim = Math.max(240, Math.min(viewWidth, viewHeight));
  // Frame ~10-14x horizon radius comfortably, bounded by arena size
  const horizonSpan = Math.max(24, horizonRadius) * 15;
  const extentSpan = Math.max(260, worldExtentX * 0.72);
  const targetWorldSpan = Math.min(extentSpan, Math.max(380, horizonSpan));
  const autoZoom = minDim / targetWorldSpan;
  return clampZoom(autoZoom * clampZoom(userZoomMultiplier));
}

export function projectWorldToScreen(
  wx: number,
  wy: number,
  camX: number,
  camY: number,
  zoom: number,
  viewWidth: number,
  viewHeight: number,
  out?: Vec2,
): Vec2 {
  const target = out ?? { x: 0, y: 0 };
  target.x = viewWidth * 0.5 + (wx - camX) * zoom;
  target.y = viewHeight * 0.5 + (wy - camY) * zoom;
  return target;
}

export function screenToWorld(
  sx: number,
  sy: number,
  camX: number,
  camY: number,
  zoom: number,
  viewWidth: number,
  viewHeight: number,
  out?: Vec2,
): Vec2 {
  const target = out ?? { x: 0, y: 0 };
  const safeZoom = Math.max(0.05, zoom);
  target.x = camX + (sx - viewWidth * 0.5) / safeZoom;
  target.y = camY + (sy - viewHeight * 0.5) / safeZoom;
  return target;
}

export function getTierPalette(tierIndex: number): TierPalette {
  const clamped = Math.min(5, Math.max(1, Math.trunc(tierIndex) || 1));
  return TIER_PALETTES[clamped] ?? TIER_PALETTES[1]!;
}

/**
 * Maps Tier 1 BioVisual / BodyClass codes to the pre-exported WebP sprite sheet IDs.
 * Returns null for structural walls, vesicles, and multi-layered apex bosses rendered procedurally.
 */
export function resolveTier1SpriteId(
  tierIndex: number,
  visualType: number,
  bodyClass: number,
): Tier1SpriteId | null {
  if (tierIndex !== 1) return null;
  switch (visualType) {
    case BioVisual.CrawlingMite:
      return "amoeba";
    case BioVisual.FlagellateSwimmer:
      return "ciliate";
    case BioVisual.CrystalShard:
      return "crystal_shards";
    case BioVisual.Lysosome:
      return "rotifer";
    default:
      if (bodyClass === BodyClass.Debris) return "crystal_shards";
      return null;
  }
}

export function formatMassLog10(log10Mass: number): string {
  if (!Number.isFinite(log10Mass)) return "—";
  const exp = Math.floor(log10Mass);
  const mantissa = Math.pow(10, log10Mass - exp);
  return `${mantissa.toFixed(2)}e${exp} kg`;
}

export function formatRulesetLabel(ruleset: number): string {
  return ruleset === ArenaRuleset.CampaignStadium
    ? "Area 1: Campaign Stadium"
    : "Classic Arena (5 Tiers)";
}

export function formatOutcomeLabel(outcome: number): {
  title: string;
  victory: boolean;
} {
  switch (outcome) {
    case MatchOutcome.VictoryByConsumption:
      return { title: "Rivals Devoured — Supremacy Victory", victory: true };
    case MatchOutcome.VictoryGreatAttractor:
      return { title: "Great Attractor Consumed — Cosmic Ascension", victory: true };
    case MatchOutcome.VictoryAreaCleared:
      return { title: "Cellular Rift Escaped — Area 1 Cleared", victory: true };
    case MatchOutcome.DefeatCollapsed:
      return { title: "Singularity Collapsed", victory: false };
    default:
      return { title: "Simulation Active", victory: true };
  }
}

export function formatArea1Stage(stage: number): string {
  switch (stage) {
    case Area1Stage.BreachAnchors:
      return "Breach Bio-Anchors";
    case Area1Stage.HeartUnlocked:
      return "East Seal Broken — Destroy Mitotic Leviathan";
    case Area1Stage.RiftOpen:
      return "Rift Open — Enter Eastern Escape Portal";
    case Area1Stage.Cleared:
      return "Area 1 Cleared";
    default:
      return "Sector Active";
  }
}

export function parseWorldSeed(raw: string): number {
  const trimmed = raw.trim();
  if (!/^\d+$/.test(trimmed)) return DEFAULT_WORLD_SEED;
  const parsed = Number.parseInt(trimmed, 10);
  if (!Number.isSafeInteger(parsed) || parsed < 0) return DEFAULT_WORLD_SEED;
  return parsed;
}
