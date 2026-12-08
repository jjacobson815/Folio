/**
 * Zero-allocation binary snapshot reader matching:
 *   public/demos/accretion/wasm/contract.json (abiVersion: 1)
 *
 * All offsets are in 32-bit words relative to `wordStart = ptr >>> 2`.
 */

export const CONTRACT_ABI_VERSION = 1;
export const SNAPSHOT_WORD_SIZE_BYTES = 4;
export const SNAPSHOT_TOTAL_WORDS = 50360;
export const SNAPSHOT_TOTAL_BYTES = 201440;

export const HEADER_WORD_OFFSET = 0;
export const HEADER_WORD_COUNT = 40;

export const ATTRACTORS_WORD_OFFSET = 40;
export const ATTRACTORS_MAX_COUNT = 8;
export const ATTRACTORS_STRIDE_WORDS = 14;

export const BODIES_WORD_OFFSET = 152;
export const BODIES_MAX_COUNT = 4096;
export const BODIES_STRIDE_WORDS = 12;

export const WALLS_WORD_OFFSET = 49304;
export const WALLS_MAX_COUNT = 64;
export const WALLS_STRIDE_WORDS = 8;

export const ZONES_WORD_OFFSET = 49816;
export const ZONES_MAX_COUNT = 32;
export const ZONES_STRIDE_WORDS = 7;

export const EVENTS_WORD_OFFSET = 50040;
export const EVENTS_MAX_COUNT = 64;
export const EVENTS_STRIDE_WORDS = 5;

export const HeaderOffset = {
  Tick: 0,
  TierIndex: 1,
  Ruleset: 2,
  Outcome: 3,
  Stage: 4,
  BioAnchorsRemaining: 5,
  WorldExtentX: 6,
  WorldExtentY: 7,
  PlayerAlive: 8,
  PlayerLevel: 9,
  PlayerDraftOpen: 10,
  DraftChoice0: 11,
  DraftChoice1: 12,
  DraftChoice2: 13,
  PlayerPendingDrafts: 14,
  PlayerMassLog10: 15,
  PlayerProgress: 16,
  PlayerRespawnsLeft: 17,
  PlayerConsumedCount: 18,
  PlayerKills: 19,
  PlayerCooldown0: 20,
  PlayerCooldown1: 21,
  PlayerCooldown2: 22,
  PlayerCooldown3: 23,
  PlayerMaxCooldown0: 24,
  PlayerMaxCooldown1: 25,
  PlayerMaxCooldown2: 26,
  PlayerMaxCooldown3: 27,
  PlayerActiveFlags: 28,
  PlayerSynergyFlags: 29,
  PlayerMutationMask: 30,
  AutopilotActive: 31,
  AttractorCount: 32,
  BodyCount: 33,
  WallCount: 34,
  ZoneCount: 35,
  EventCount: 36,
  PlayerLanceDirX: 37,
  PlayerLanceDirY: 38,
  SovereignIntegrity: 39,
} as const;

export const AttractorOffset = {
  Id: 0,
  IsRival: 1,
  Alive: 2,
  Archetype: 3,
  PosX: 4,
  PosY: 5,
  VelX: 6,
  VelY: 7,
  HorizonRadius: 8,
  InfluenceRadius: 9,
  Progress: 10,
  Spin: 11,
  ActiveFlags: 12,
  OrbitCount: 13,
} as const;

export const BodyOffset = {
  PosX: 0,
  PosY: 1,
  VelX: 2,
  VelY: 3,
  Mass: 4,
  MassResistance: 5,
  Strain: 6,
  EntityId: 7,
  VisualType: 8,
  BodyClass: 9,
  OrbitState: 10,
  ArmorPlates: 11,
} as const;

export const WallOffset = {
  StartX: 0,
  StartY: 1,
  EndX: 2,
  EndY: 3,
  Thickness: 4,
  Kind: 5,
  Broken: 6,
  StrainRatio: 7,
} as const;

export const ZoneOffset = {
  CenterX: 0,
  CenterY: 1,
  DirX: 2,
  DirY: 3,
  Radius: 4,
  Kind: 5,
  Active: 6,
} as const;

export const EventOffset = {
  Kind: 0,
  PosX: 1,
  PosY: 2,
  Value: 3,
  BodyClass: 4,
} as const;

export const InputButtons = {
  BtnMobility: 1,
  BtnPrimary: 2,
  BtnOffensive: 4,
  BtnUltimate: 8,
  BtnDraft1: 16,
  BtnDraft2: 32,
  BtnDraft3: 64,
  BtnLash: 128,
} as const;

export const ActiveFlags = {
  Surge: 1,
  Jet: 2,
  Dash: 4,
  PhaseParry: 8,
  Destabilized: 16,
  AtpSurge: 32,
  Paralysis: 64,
  Isolation: 128,
  Invuln: 256,
  LashCooldown: 512,
} as const;

export const ArenaRuleset = {
  ClassicArena: 0,
  CampaignStadium: 1,
} as const;

export const ArchetypeId = {
  SchwarzschildMaw: 0,
  KerrVortex: 1,
  QuasarEngine: 2,
} as const;

export const MatchOutcome = {
  Ongoing: 0,
  VictoryByConsumption: 1,
  VictoryGreatAttractor: 2,
  DefeatCollapsed: 3,
  VictoryAreaCleared: 4,
} as const;

export const Area1Stage = {
  BreachAnchors: 0,
  HeartUnlocked: 1,
  RiftOpen: 2,
  Cleared: 3,
} as const;

export const MutationTag = {
  Gravity: 0,
  Spin: 1,
  Mobility: 2,
  Economy: 3,
  Defense: 4,
} as const;

export const BodyClass = {
  Sub: 0,
  Tethered: 1,
  Hazard: 2,
  Apex: 3,
  Debris: 4,
  Ballistic: 5,
} as const;

export const OrbitState = {
  Free: 0,
  Orbiting: 1,
  BallisticProjectile: 2,
} as const;

export const WallKind = {
  SolidBasalt: 0,
  DestructibleCrust: 1,
  SemiPermeableGate: 2,
  ReflectiveCrystal: 3,
} as const;

export const HazardZoneKind = {
  LinearCurrent: 0,
  VortexEddy: 1,
  CrushingPressure: 2,
  SolarFlareSweep: 3,
  StealthPocket: 4,
} as const;

export const PhysEventKind = {
  Consumed: 0,
  ShedHit: 1,
  TetherBroken: 2,
  ArmorStripped: 3,
  BallisticHit: 4,
  WallShattered: 5,
  TidalShearCrit: 6,
  GravityShift: 7,
  LensingDeflect: 8,
  PhaseShiftRebase: 9,
} as const;

export const BioVisual = {
  NutrientVesicle: 1,
  LipidMembrane: 50,
  Mitochondrion: 60,
  BioticGenerator: 68,
  CrawlingMite: 70,
  FlagellateSwimmer: 71,
  CrystalShard: 72,
  Lysosome: 110,
  ViralCapsid: 120,
  MitoticLeviathan: 201,
  MitoticDaughter: 202,
} as const;

export const AbyssalVisual = {
  SchoolingKrill: 10,
  VentPyrite: 20,
  CoralMembrane: 55,
  ArmoredIsopod: 70,
  StingingSiphonophore: 130,
  AbyssalBehemoth: 203,
  ContainmentDrone: 204,
} as const;

export const OrbitalVisual = {
  OrbitalSatellite: 30,
  CapacitorCluster: 31,
  TectonicPlateNode: 62,
  MagneticPylon: 63,
  DefenseFleetInterceptor: 112,
  EmpContainmentMine: 113,
  PlanetaryAegisGrid: 205,
  OrbitalCoreReactor: 208,
} as const;

export interface SnapshotHeader {
  tick: number;
  tierIndex: number;
  ruleset: number;
  outcome: number;
  stage: number;
  bioAnchorsRemaining: number;
  worldExtentX: number;
  worldExtentY: number;
  playerAlive: boolean;
  playerLevel: number;
  playerDraftOpen: boolean;
  draftChoice0: number;
  draftChoice1: number;
  draftChoice2: number;
  playerPendingDrafts: number;
  playerMassLog10: number;
  playerProgress: number;
  playerRespawnsLeft: number;
  playerConsumedCount: number;
  playerKills: number;
  playerCooldown0: number;
  playerCooldown1: number;
  playerCooldown2: number;
  playerCooldown3: number;
  playerMaxCooldown0: number;
  playerMaxCooldown1: number;
  playerMaxCooldown2: number;
  playerMaxCooldown3: number;
  playerActiveFlags: number;
  playerSynergyFlags: number;
  playerMutationMask: number;
  autopilotActive: boolean;
  attractorCount: number;
  bodyCount: number;
  wallCount: number;
  zoneCount: number;
  eventCount: number;
  playerLanceDirX: number;
  playerLanceDirY: number;
  sovereignIntegrity: number;
}

export interface AttractorSnapshot {
  id: number;
  isRival: boolean;
  alive: boolean;
  archetype: number;
  posX: number;
  posY: number;
  velX: number;
  velY: number;
  horizonRadius: number;
  influenceRadius: number;
  progress: number;
  spin: number;
  activeFlags: number;
  orbitCount: number;
}

export interface BodySnapshot {
  posX: number;
  posY: number;
  velX: number;
  velY: number;
  mass: number;
  massResistance: number;
  strain: number;
  entityId: number;
  visualType: number;
  bodyClass: number;
  orbitState: number;
  armorPlates: number;
}

export interface WallSnapshot {
  startX: number;
  startY: number;
  endX: number;
  endY: number;
  thickness: number;
  kind: number;
  broken: boolean;
  strainRatio: number;
}

export interface ZoneSnapshot {
  centerX: number;
  centerY: number;
  dirX: number;
  dirY: number;
  radius: number;
  kind: number;
  active: boolean;
}

export interface PhysEventSnapshot {
  kind: number;
  posX: number;
  posY: number;
  value: number;
  bodyClass: number;
}

export function createSnapshotHeader(): SnapshotHeader {
  return {
    tick: 0,
    tierIndex: 1,
    ruleset: 0,
    outcome: 0,
    stage: 0,
    bioAnchorsRemaining: 0,
    worldExtentX: 1400,
    worldExtentY: 1400,
    playerAlive: true,
    playerLevel: 1,
    playerDraftOpen: false,
    draftChoice0: -1,
    draftChoice1: -1,
    draftChoice2: -1,
    playerPendingDrafts: 0,
    playerMassLog10: -11,
    playerProgress: 0,
    playerRespawnsLeft: 0,
    playerConsumedCount: 0,
    playerKills: 0,
    playerCooldown0: 0,
    playerCooldown1: 0,
    playerCooldown2: 0,
    playerCooldown3: 0,
    playerMaxCooldown0: 180,
    playerMaxCooldown1: 300,
    playerMaxCooldown2: 360,
    playerMaxCooldown3: 1200,
    playerActiveFlags: 0,
    playerSynergyFlags: 0,
    playerMutationMask: 0,
    autopilotActive: true,
    attractorCount: 0,
    bodyCount: 0,
    wallCount: 0,
    zoneCount: 0,
    eventCount: 0,
    playerLanceDirX: 1,
    playerLanceDirY: 0,
    sovereignIntegrity: 1,
  };
}

export function createAttractorSnapshot(): AttractorSnapshot {
  return {
    id: 0,
    isRival: false,
    alive: false,
    archetype: 0,
    posX: 0,
    posY: 0,
    velX: 0,
    velY: 0,
    horizonRadius: 0,
    influenceRadius: 0,
    progress: 0,
    spin: 0,
    activeFlags: 0,
    orbitCount: 0,
  };
}

export function createBodySnapshot(): BodySnapshot {
  return {
    posX: 0,
    posY: 0,
    velX: 0,
    velY: 0,
    mass: 0,
    massResistance: 0,
    strain: 0,
    entityId: 0,
    visualType: 0,
    bodyClass: 0,
    orbitState: 0,
    armorPlates: 0,
  };
}

export function createWallSnapshot(): WallSnapshot {
  return {
    startX: 0,
    startY: 0,
    endX: 0,
    endY: 0,
    thickness: 0,
    kind: 0,
    broken: false,
    strainRatio: 0,
  };
}

export function createZoneSnapshot(): ZoneSnapshot {
  return {
    centerX: 0,
    centerY: 0,
    dirX: 0,
    dirY: 0,
    radius: 0,
    kind: 0,
    active: false,
  };
}

export function createPhysEventSnapshot(): PhysEventSnapshot {
  return {
    kind: 0,
    posX: 0,
    posY: 0,
    value: 0,
    bodyClass: 0,
  };
}

/**
 * Reads all 40 header fields directly from WASM typed array views into `out`
 * with zero heap allocations.
 */
export function readHeaderInto(
  i32: Int32Array,
  f32: Float32Array,
  wordStart: number,
  out: SnapshotHeader,
): SnapshotHeader {
  out.tick = (i32[wordStart + HeaderOffset.Tick] ?? 0) >>> 0;
  out.tierIndex = i32[wordStart + HeaderOffset.TierIndex] ?? 1;
  out.ruleset = i32[wordStart + HeaderOffset.Ruleset] ?? 0;
  out.outcome = i32[wordStart + HeaderOffset.Outcome] ?? 0;
  out.stage = i32[wordStart + HeaderOffset.Stage] ?? 0;
  out.bioAnchorsRemaining = i32[wordStart + HeaderOffset.BioAnchorsRemaining] ?? 0;
  out.worldExtentX = f32[wordStart + HeaderOffset.WorldExtentX] ?? 1400;
  out.worldExtentY = f32[wordStart + HeaderOffset.WorldExtentY] ?? 1400;
  out.playerAlive = (i32[wordStart + HeaderOffset.PlayerAlive] ?? 0) !== 0;
  out.playerLevel = i32[wordStart + HeaderOffset.PlayerLevel] ?? 1;
  out.playerDraftOpen = (i32[wordStart + HeaderOffset.PlayerDraftOpen] ?? 0) !== 0;
  out.draftChoice0 = i32[wordStart + HeaderOffset.DraftChoice0] ?? -1;
  out.draftChoice1 = i32[wordStart + HeaderOffset.DraftChoice1] ?? -1;
  out.draftChoice2 = i32[wordStart + HeaderOffset.DraftChoice2] ?? -1;
  out.playerPendingDrafts = i32[wordStart + HeaderOffset.PlayerPendingDrafts] ?? 0;
  out.playerMassLog10 = f32[wordStart + HeaderOffset.PlayerMassLog10] ?? 0;
  out.playerProgress = f32[wordStart + HeaderOffset.PlayerProgress] ?? 0;
  out.playerRespawnsLeft = i32[wordStart + HeaderOffset.PlayerRespawnsLeft] ?? 0;
  out.playerConsumedCount = i32[wordStart + HeaderOffset.PlayerConsumedCount] ?? 0;
  out.playerKills = i32[wordStart + HeaderOffset.PlayerKills] ?? 0;
  out.playerCooldown0 = i32[wordStart + HeaderOffset.PlayerCooldown0] ?? 0;
  out.playerCooldown1 = i32[wordStart + HeaderOffset.PlayerCooldown1] ?? 0;
  out.playerCooldown2 = i32[wordStart + HeaderOffset.PlayerCooldown2] ?? 0;
  out.playerCooldown3 = i32[wordStart + HeaderOffset.PlayerCooldown3] ?? 0;
  out.playerMaxCooldown0 = Math.max(1, i32[wordStart + HeaderOffset.PlayerMaxCooldown0] ?? 1);
  out.playerMaxCooldown1 = Math.max(1, i32[wordStart + HeaderOffset.PlayerMaxCooldown1] ?? 1);
  out.playerMaxCooldown2 = Math.max(1, i32[wordStart + HeaderOffset.PlayerMaxCooldown2] ?? 1);
  out.playerMaxCooldown3 = Math.max(1, i32[wordStart + HeaderOffset.PlayerMaxCooldown3] ?? 1);
  out.playerActiveFlags = i32[wordStart + HeaderOffset.PlayerActiveFlags] ?? 0;
  out.playerSynergyFlags = i32[wordStart + HeaderOffset.PlayerSynergyFlags] ?? 0;
  out.playerMutationMask = (i32[wordStart + HeaderOffset.PlayerMutationMask] ?? 0) >>> 0;
  out.autopilotActive = (i32[wordStart + HeaderOffset.AutopilotActive] ?? 0) !== 0;
  out.attractorCount = clampCount(i32[wordStart + HeaderOffset.AttractorCount] ?? 0, ATTRACTORS_MAX_COUNT);
  out.bodyCount = clampCount(i32[wordStart + HeaderOffset.BodyCount] ?? 0, BODIES_MAX_COUNT);
  out.wallCount = clampCount(i32[wordStart + HeaderOffset.WallCount] ?? 0, WALLS_MAX_COUNT);
  out.zoneCount = clampCount(i32[wordStart + HeaderOffset.ZoneCount] ?? 0, ZONES_MAX_COUNT);
  out.eventCount = clampCount(i32[wordStart + HeaderOffset.EventCount] ?? 0, EVENTS_MAX_COUNT);
  out.playerLanceDirX = f32[wordStart + HeaderOffset.PlayerLanceDirX] ?? 0;
  out.playerLanceDirY = f32[wordStart + HeaderOffset.PlayerLanceDirY] ?? 0;
  out.sovereignIntegrity = f32[wordStart + HeaderOffset.SovereignIntegrity] ?? 1;
  return out;
}

export function readAttractorInto(
  i32: Int32Array,
  f32: Float32Array,
  wordStart: number,
  index: number,
  out: AttractorSnapshot,
): AttractorSnapshot {
  const base = wordStart + ATTRACTORS_WORD_OFFSET + index * ATTRACTORS_STRIDE_WORDS;
  out.id = i32[base + AttractorOffset.Id] ?? 0;
  out.isRival = (i32[base + AttractorOffset.IsRival] ?? 0) !== 0;
  out.alive = (i32[base + AttractorOffset.Alive] ?? 0) !== 0;
  out.archetype = i32[base + AttractorOffset.Archetype] ?? 0;
  out.posX = f32[base + AttractorOffset.PosX] ?? 0;
  out.posY = f32[base + AttractorOffset.PosY] ?? 0;
  out.velX = f32[base + AttractorOffset.VelX] ?? 0;
  out.velY = f32[base + AttractorOffset.VelY] ?? 0;
  out.horizonRadius = f32[base + AttractorOffset.HorizonRadius] ?? 0;
  out.influenceRadius = f32[base + AttractorOffset.InfluenceRadius] ?? 0;
  out.progress = f32[base + AttractorOffset.Progress] ?? 0;
  out.spin = f32[base + AttractorOffset.Spin] ?? 0;
  out.activeFlags = i32[base + AttractorOffset.ActiveFlags] ?? 0;
  out.orbitCount = i32[base + AttractorOffset.OrbitCount] ?? 0;
  return out;
}

export function readBodyInto(
  i32: Int32Array,
  f32: Float32Array,
  wordStart: number,
  index: number,
  out: BodySnapshot,
): BodySnapshot {
  const base = wordStart + BODIES_WORD_OFFSET + index * BODIES_STRIDE_WORDS;
  out.posX = f32[base + BodyOffset.PosX] ?? 0;
  out.posY = f32[base + BodyOffset.PosY] ?? 0;
  out.velX = f32[base + BodyOffset.VelX] ?? 0;
  out.velY = f32[base + BodyOffset.VelY] ?? 0;
  out.mass = f32[base + BodyOffset.Mass] ?? 0;
  out.massResistance = f32[base + BodyOffset.MassResistance] ?? 0;
  out.strain = f32[base + BodyOffset.Strain] ?? 0;
  out.entityId = (i32[base + BodyOffset.EntityId] ?? 0) >>> 0;
  out.visualType = i32[base + BodyOffset.VisualType] ?? 0;
  out.bodyClass = i32[base + BodyOffset.BodyClass] ?? 0;
  out.orbitState = i32[base + BodyOffset.OrbitState] ?? 0;
  out.armorPlates = i32[base + BodyOffset.ArmorPlates] ?? 0;
  return out;
}

export function readWallInto(
  i32: Int32Array,
  f32: Float32Array,
  wordStart: number,
  index: number,
  out: WallSnapshot,
): WallSnapshot {
  const base = wordStart + WALLS_WORD_OFFSET + index * WALLS_STRIDE_WORDS;
  out.startX = f32[base + WallOffset.StartX] ?? 0;
  out.startY = f32[base + WallOffset.StartY] ?? 0;
  out.endX = f32[base + WallOffset.EndX] ?? 0;
  out.endY = f32[base + WallOffset.EndY] ?? 0;
  out.thickness = f32[base + WallOffset.Thickness] ?? 0;
  out.kind = i32[base + WallOffset.Kind] ?? 0;
  out.broken = (i32[base + WallOffset.Broken] ?? 0) !== 0;
  out.strainRatio = f32[base + WallOffset.StrainRatio] ?? 0;
  return out;
}

export function readZoneInto(
  i32: Int32Array,
  f32: Float32Array,
  wordStart: number,
  index: number,
  out: ZoneSnapshot,
): ZoneSnapshot {
  const base = wordStart + ZONES_WORD_OFFSET + index * ZONES_STRIDE_WORDS;
  out.centerX = f32[base + ZoneOffset.CenterX] ?? 0;
  out.centerY = f32[base + ZoneOffset.CenterY] ?? 0;
  out.dirX = f32[base + ZoneOffset.DirX] ?? 0;
  out.dirY = f32[base + ZoneOffset.DirY] ?? 0;
  out.radius = f32[base + ZoneOffset.Radius] ?? 0;
  out.kind = i32[base + ZoneOffset.Kind] ?? 0;
  out.active = (i32[base + ZoneOffset.Active] ?? 0) !== 0;
  return out;
}

export function readEventInto(
  i32: Int32Array,
  f32: Float32Array,
  wordStart: number,
  index: number,
  out: PhysEventSnapshot,
): PhysEventSnapshot {
  const base = wordStart + EVENTS_WORD_OFFSET + index * EVENTS_STRIDE_WORDS;
  out.kind = i32[base + EventOffset.Kind] ?? 0;
  out.posX = f32[base + EventOffset.PosX] ?? 0;
  out.posY = f32[base + EventOffset.PosY] ?? 0;
  out.value = f32[base + EventOffset.Value] ?? 0;
  out.bodyClass = i32[base + EventOffset.BodyClass] ?? 0;
  return out;
}

function clampCount(value: number, max: number): number {
  if (value <= 0) return 0;
  return value > max ? max : value;
}
