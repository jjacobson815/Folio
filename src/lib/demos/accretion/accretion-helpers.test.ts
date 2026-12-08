import { describe, expect, it } from "vitest";
import {
  clampZoom,
  composeButtonsMask,
  computeBaseCameraZoom,
  formatMassLog10,
  getTierPalette,
  normalizeInputVector,
  parseWorldSeed,
  projectWorldToScreen,
  resolveTier1SpriteId,
  screenToWorld,
} from "./accretion-helpers";
import {
  ATTRACTORS_STRIDE_WORDS,
  ATTRACTORS_WORD_OFFSET,
  AttractorOffset,
  BODIES_STRIDE_WORDS,
  BODIES_WORD_OFFSET,
  BioVisual,
  BodyClass,
  BodyOffset,
  EVENTS_STRIDE_WORDS,
  EVENTS_WORD_OFFSET,
  EventOffset,
  HeaderOffset,
  InputButtons,
  SNAPSHOT_TOTAL_WORDS,
  WALLS_STRIDE_WORDS,
  WALLS_WORD_OFFSET,
  WallOffset,
  ZONES_STRIDE_WORDS,
  ZONES_WORD_OFFSET,
  ZoneOffset,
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
} from "./snapshot-reader";

describe("snapshot-reader binary contract", () => {
  it("parses header, attractors, bodies, walls, zones, and events at exact contract offsets", () => {
    const wordStart = 16;
    const buf = new ArrayBuffer((wordStart + SNAPSHOT_TOTAL_WORDS) * 4);
    const i32 = new Int32Array(buf);
    const f32 = new Float32Array(buf);

    // Header
    i32[wordStart + HeaderOffset.Tick] = 360;
    i32[wordStart + HeaderOffset.TierIndex] = 3;
    i32[wordStart + HeaderOffset.Ruleset] = 1;
    i32[wordStart + HeaderOffset.Outcome] = 0;
    i32[wordStart + HeaderOffset.Stage] = 2;
    i32[wordStart + HeaderOffset.BioAnchorsRemaining] = 1;
    f32[wordStart + HeaderOffset.WorldExtentX] = 2400;
    f32[wordStart + HeaderOffset.WorldExtentY] = 1600;
    i32[wordStart + HeaderOffset.PlayerAlive] = 1;
    i32[wordStart + HeaderOffset.PlayerLevel] = 4;
    i32[wordStart + HeaderOffset.PlayerDraftOpen] = 1;
    i32[wordStart + HeaderOffset.DraftChoice0] = 5;
    i32[wordStart + HeaderOffset.DraftChoice1] = 12;
    i32[wordStart + HeaderOffset.DraftChoice2] = 19;
    f32[wordStart + HeaderOffset.PlayerMassLog10] = -8.5;
    f32[wordStart + HeaderOffset.PlayerProgress] = 0.625;
    i32[wordStart + HeaderOffset.AutopilotActive] = 1;
    i32[wordStart + HeaderOffset.AttractorCount] = 1;
    i32[wordStart + HeaderOffset.BodyCount] = 1;
    i32[wordStart + HeaderOffset.WallCount] = 1;
    i32[wordStart + HeaderOffset.ZoneCount] = 1;
    i32[wordStart + HeaderOffset.EventCount] = 1;
    f32[wordStart + HeaderOffset.PlayerLanceDirX] = 0.6;
    f32[wordStart + HeaderOffset.PlayerLanceDirY] = 0.8;
    f32[wordStart + HeaderOffset.SovereignIntegrity] = 0.75;

    // Attractor 0
    const aBase = wordStart + ATTRACTORS_WORD_OFFSET + 0 * ATTRACTORS_STRIDE_WORDS;
    i32[aBase + AttractorOffset.Id] = 0;
    i32[aBase + AttractorOffset.IsRival] = 0;
    i32[aBase + AttractorOffset.Alive] = 1;
    i32[aBase + AttractorOffset.Archetype] = 1;
    f32[aBase + AttractorOffset.PosX] = 125.5;
    f32[aBase + AttractorOffset.PosY] = -42.25;
    f32[aBase + AttractorOffset.HorizonRadius] = 28.5;
    f32[aBase + AttractorOffset.InfluenceRadius] = 180;
    i32[aBase + AttractorOffset.OrbitCount] = 7;

    // Body 0
    const bBase = wordStart + BODIES_WORD_OFFSET + 0 * BODIES_STRIDE_WORDS;
    f32[bBase + BodyOffset.PosX] = -310;
    f32[bBase + BodyOffset.PosY] = 95;
    f32[bBase + BodyOffset.Mass] = 14.5;
    i32[bBase + BodyOffset.EntityId] = 9001;
    i32[bBase + BodyOffset.VisualType] = BioVisual.FlagellateSwimmer;
    i32[bBase + BodyOffset.BodyClass] = BodyClass.Sub;
    i32[bBase + BodyOffset.ArmorPlates] = 2;

    // Wall 0
    const wBase = wordStart + WALLS_WORD_OFFSET + 0 * WALLS_STRIDE_WORDS;
    f32[wBase + WallOffset.StartX] = -100;
    f32[wBase + WallOffset.EndX] = 100;
    f32[wBase + WallOffset.Thickness] = 16;
    i32[wBase + WallOffset.Kind] = 1;
    i32[wBase + WallOffset.Broken] = 0;
    f32[wBase + WallOffset.StrainRatio] = 0.5;

    // Zone 0
    const zBase = wordStart + ZONES_WORD_OFFSET + 0 * ZONES_STRIDE_WORDS;
    f32[zBase + ZoneOffset.CenterX] = 400;
    f32[zBase + ZoneOffset.CenterY] = -200;
    f32[zBase + ZoneOffset.Radius] = 160;
    i32[zBase + ZoneOffset.Kind] = 1;
    i32[zBase + ZoneOffset.Active] = 1;

    // Event 0
    const eBase = wordStart + EVENTS_WORD_OFFSET + 0 * EVENTS_STRIDE_WORDS;
    i32[eBase + EventOffset.Kind] = 6;
    f32[eBase + EventOffset.PosX] = 55;
    f32[eBase + EventOffset.PosY] = -12;
    f32[eBase + EventOffset.Value] = 99;
    i32[eBase + EventOffset.BodyClass] = 3;

    const header = createSnapshotHeader();
    readHeaderInto(i32, f32, wordStart, header);
    expect(header.tick).toBe(360);
    expect(header.tierIndex).toBe(3);
    expect(header.ruleset).toBe(1);
    expect(header.worldExtentX).toBe(2400);
    expect(header.playerDraftOpen).toBe(true);
    expect(header.draftChoice0).toBe(5);
    expect(header.draftChoice1).toBe(12);
    expect(header.draftChoice2).toBe(19);
    expect(header.playerMassLog10).toBeCloseTo(-8.5, 4);
    expect(header.playerLanceDirX).toBeCloseTo(0.6, 4);
    expect(header.sovereignIntegrity).toBeCloseTo(0.75, 4);

    const attr = createAttractorSnapshot();
    readAttractorInto(i32, f32, wordStart, 0, attr);
    expect(attr.alive).toBe(true);
    expect(attr.isRival).toBe(false);
    expect(attr.posX).toBeCloseTo(125.5, 4);
    expect(attr.posY).toBeCloseTo(-42.25, 4);
    expect(attr.orbitCount).toBe(7);

    const body = createBodySnapshot();
    readBodyInto(i32, f32, wordStart, 0, body);
    expect(body.entityId).toBe(9001);
    expect(body.visualType).toBe(BioVisual.FlagellateSwimmer);
    expect(body.armorPlates).toBe(2);

    const wall = createWallSnapshot();
    readWallInto(i32, f32, wordStart, 0, wall);
    expect(wall.thickness).toBe(16);
    expect(wall.strainRatio).toBeCloseTo(0.5, 4);
    expect(wall.broken).toBe(false);

    const zone = createZoneSnapshot();
    readZoneInto(i32, f32, wordStart, 0, zone);
    expect(zone.active).toBe(true);
    expect(zone.radius).toBe(160);

    const ev = createPhysEventSnapshot();
    readEventInto(i32, f32, wordStart, 0, ev);
    expect(ev.kind).toBe(6);
    expect(ev.posX).toBe(55);
    expect(ev.bodyClass).toBe(3);
  });
});

describe("accretion pure helpers", () => {
  it("normalizes input vectors accurately and rejects NaN", () => {
    const diag = normalizeInputVector(1, 1, true);
    expect(Math.hypot(diag.x, diag.y)).toBeCloseTo(1, 5);
    expect(diag.x).toBeCloseTo(Math.SQRT1_2, 5);

    const subUnit = normalizeInputVector(0.3, 0.4, false);
    expect(subUnit.x).toBeCloseTo(0.3, 5);
    expect(subUnit.y).toBeCloseTo(0.4, 5);

    const invalid = normalizeInputVector(Number.NaN, 5);
    expect(invalid).toEqual({ x: 0, y: 0 });
  });

  it("composes button bitmasks matching InputButtons contract", () => {
    expect(composeButtonsMask({})).toBe(0);
    expect(
      composeButtonsMask({
        mobility: true,
        offensive: true,
        draft2: true,
        lash: true,
      }),
    ).toBe(
      InputButtons.BtnMobility |
        InputButtons.BtnOffensive |
        InputButtons.BtnDraft2 |
        InputButtons.BtnLash,
    );
  });

  it("inverts camera world/screen projection cleanly", () => {
    const zoom = computeBaseCameraZoom(1280, 720, 22, 1400, 1);
    expect(zoom).toBe(clampZoom(zoom));

    const screen = projectWorldToScreen(150, -80, 50, 20, zoom, 1280, 720);
    const back = screenToWorld(screen.x, screen.y, 50, 20, zoom, 1280, 720);
    expect(back.x).toBeCloseTo(150, 4);
    expect(back.y).toBeCloseTo(-80, 4);
  });

  it("maps all 5 tiers to distinct palettes and Tier 1 sprites", () => {
    const names = new Set([1, 2, 3, 4, 5].map((t) => getTierPalette(t).name));
    expect(names.size).toBe(5);
    expect(getTierPalette(99).tierIndex).toBe(5);
    expect(getTierPalette(-1).tierIndex).toBe(1);

    expect(resolveTier1SpriteId(1, BioVisual.CrawlingMite, BodyClass.Sub)).toBe("amoeba");
    expect(resolveTier1SpriteId(1, BioVisual.FlagellateSwimmer, BodyClass.Sub)).toBe("ciliate");
    expect(resolveTier1SpriteId(1, BioVisual.CrystalShard, BodyClass.Sub)).toBe("crystal_shards");
    expect(resolveTier1SpriteId(1, BioVisual.Lysosome, BodyClass.Hazard)).toBe("rotifer");
    expect(resolveTier1SpriteId(2, BioVisual.CrawlingMite, BodyClass.Sub)).toBeNull();
  });

  it("formats mass and validates world seeds", () => {
    expect(formatMassLog10(-11)).toBe("1.00e-11 kg");
    expect(parseWorldSeed("424242")).toBe(424242);
    expect(parseWorldSeed("not-a-seed")).toBe(133742);
  });
});
