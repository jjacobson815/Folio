"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Activity,
  Bot,
  ChevronDown,
  ChevronUp,
  Copy,
  Check,
  Maximize2,
  Minimize2,
  RefreshCw,
  Shuffle,
  Sparkles,
  Trophy,
  AlertTriangle,
} from "lucide-react";
import {
  AccretionCanvas,
  type HudTelemetrySnapshot,
} from "@/components/demos/accretion/accretion-canvas";
import {
  ARCHETYPE_SUMMARY,
  DEFAULT_SKILL_NAMES,
  DEFAULT_WORLD_SEED,
  SKILL_KEY_LABELS,
  formatArea1Stage,
  formatMassLog10,
  formatOutcomeLabel,
  formatRulesetLabel,
  getTierPalette,
  parseWorldSeed,
  type ButtonInputState,
  type StaticMatchMetadata,
} from "@/lib/demos/accretion/accretion-helpers";
import {
  loadAccretionWasm,
  type AccretionWasmHandle,
} from "@/lib/demos/accretion/accretion-wasm";
import {
  ArchetypeId,
  ArenaRuleset,
  MatchOutcome,
} from "@/lib/demos/accretion/snapshot-reader";

const INITIAL_HUD: HudTelemetrySnapshot = {
  tick: 0,
  tierIndex: 1,
  ruleset: ArenaRuleset.ClassicArena,
  outcome: MatchOutcome.Ongoing,
  stage: 0,
  bioAnchorsRemaining: 0,
  playerAlive: true,
  playerLevel: 1,
  playerDraftOpen: false,
  draftChoices: [-1, -1, -1],
  playerPendingDrafts: 0,
  playerMassLog10: -11,
  playerProgress: 0,
  playerRespawnsLeft: 0,
  playerConsumedCount: 0,
  playerKills: 0,
  cooldowns: [0, 0, 0, 0],
  maxCooldowns: [180, 300, 360, 1200],
  playerActiveFlags: 0,
  autopilotActive: true,
  attractorCount: 1,
  bodyCount: 0,
  simStepMs: 0,
  sovereignIntegrity: 1,
};

export function AccretionDemo() {
  const stageContainerRef = useRef<HTMLDivElement | null>(null);
  const buttonPulseRef = useRef<ButtonInputState>({});

  const [wasmHandle, setWasmHandle] = useState<AccretionWasmHandle | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [metadata, setMetadata] = useState<StaticMatchMetadata | null>(null);
  const [hud, setHud] = useState<HudTelemetrySnapshot>(INITIAL_HUD);

  const [ruleset, setRuleset] = useState<number>(ArenaRuleset.ClassicArena);
  const [archetype, setArchetype] = useState<number>(ArchetypeId.KerrVortex);
  const [worldSeed, setWorldSeed] = useState<number>(DEFAULT_WORLD_SEED);
  const [seedInput, setSeedInput] = useState<string>(String(DEFAULT_WORLD_SEED));
  const [autopilot, setAutopilot] = useState<boolean>(true);
  const [matchEpoch, setMatchEpoch] = useState<number>(0);

  const [telemetryOpen, setTelemetryOpen] = useState<boolean>(false);
  const [copiedSeed, setCopiedSeed] = useState<boolean>(false);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);

  const startMatch = useCallback(
    (
      handle: AccretionWasmHandle,
      nextSeed: number,
      nextRuleset: number,
      nextArchetype: number,
      nextAutopilot: boolean,
    ) => {
      const meta = handle.initMatch(
        nextSeed,
        nextRuleset,
        nextArchetype,
        -1,
        nextAutopilot,
      );
      setMetadata(meta);
      setMatchEpoch((prev) => prev + 1);
    },
    [],
  );

  useEffect(() => {
    let cancelled = false;
    let activeHandle: AccretionWasmHandle | null = null;

    async function boot() {
      try {
        setLoadError(null);
        const handle = await loadAccretionWasm();
        if (cancelled) {
          handle.dispose();
          return;
        }
        activeHandle = handle;
        setWasmHandle(handle);
        startMatch(
          handle,
          DEFAULT_WORLD_SEED,
          ArenaRuleset.ClassicArena,
          ArchetypeId.KerrVortex,
          true,
        );
      } catch (err: unknown) {
        if (!cancelled) {
          setLoadError(
            err instanceof Error
              ? err.message
              : "Failed to initialize .NET 8 WebAssembly simulation runtime.",
          );
        }
      }
    }

    void boot();

    return () => {
      cancelled = true;
      activeHandle?.dispose();
    };
  }, [startMatch]);

  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener("fullscreenchange", onFsChange);
    return () => document.removeEventListener("fullscreenchange", onFsChange);
  }, []);

  const handlePlayerTakeover = useCallback(() => {
    if (!wasmHandle) return;
    wasmHandle.setAutopilot(false);
    setAutopilot(false);
  }, [wasmHandle]);

  const handleToggleAutopilot = useCallback(() => {
    if (!wasmHandle) return;
    const next = !autopilot;
    wasmHandle.setAutopilot(next);
    setAutopilot(next);
  }, [wasmHandle, autopilot]);

  const handleRulesetChange = useCallback(
    (nextRuleset: number) => {
      setRuleset(nextRuleset);
      if (!wasmHandle) return;
      startMatch(wasmHandle, worldSeed, nextRuleset, archetype, autopilot);
    },
    [wasmHandle, worldSeed, archetype, autopilot, startMatch],
  );

  const handleArchetypeChange = useCallback(
    (nextArchetype: number) => {
      setArchetype(nextArchetype);
      if (!wasmHandle) return;
      startMatch(wasmHandle, worldSeed, ruleset, nextArchetype, autopilot);
    },
    [wasmHandle, worldSeed, ruleset, autopilot, startMatch],
  );

  const handleRestartMatch = useCallback(
    (overrideSeed?: number) => {
      const targetSeed = overrideSeed ?? worldSeed;
      setWorldSeed(targetSeed);
      setSeedInput(String(targetSeed));
      if (!wasmHandle) return;
      startMatch(wasmHandle, targetSeed, ruleset, archetype, autopilot);
    },
    [wasmHandle, worldSeed, ruleset, archetype, autopilot, startMatch],
  );

  const handleRandomSeed = useCallback(() => {
    const nextSeed = Math.floor(100000 + Math.random() * 899999);
    handleRestartMatch(nextSeed);
  }, [handleRestartMatch]);

  const handleApplySeed = useCallback(
    (e: React.FormEvent) => {
      e.preventDefault();
      const parsed = parseWorldSeed(seedInput);
      handleRestartMatch(parsed);
    },
    [seedInput, handleRestartMatch],
  );

  const handleCopySeed = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(String(worldSeed));
      setCopiedSeed(true);
      window.setTimeout(() => setCopiedSeed(false), 1500);
    } catch {
      // Ignore clipboard denial
    }
  }, [worldSeed]);

  const handleTriggerSkill = useCallback(
    (slot: 0 | 1 | 2 | 3) => {
      if (autopilot) {
        handlePlayerTakeover();
      }
      if (slot === 0) buttonPulseRef.current.mobility = true;
      else if (slot === 1) buttonPulseRef.current.primary = true;
      else if (slot === 2) buttonPulseRef.current.offensive = true;
      else buttonPulseRef.current.ultimate = true;
    },
    [autopilot, handlePlayerTakeover],
  );

  const handlePickDraft = useCallback(
    (choiceIndex: 0 | 1 | 2) => {
      if (autopilot) {
        handlePlayerTakeover();
      }
      if (choiceIndex === 0) buttonPulseRef.current.draft1 = true;
      else if (choiceIndex === 1) buttonPulseRef.current.draft2 = true;
      else buttonPulseRef.current.draft3 = true;
    },
    [autopilot, handlePlayerTakeover],
  );

  const handleToggleFullscreen = useCallback(async () => {
    const el = stageContainerRef.current;
    if (!el) return;
    try {
      if (!document.fullscreenElement) {
        await el.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // Ignore fullscreen denial
    }
  }, []);

  const tierPalette = getTierPalette(hud.tierIndex);
  const currentTierMeta = useMemo(
    () => metadata?.tiers.find((t) => t.index === hud.tierIndex) ?? null,
    [metadata, hud.tierIndex],
  );
  const mutationById = useMemo(() => {
    const map = new Map<number, { name: string; tagName: string }>();
    for (const m of metadata?.mutations ?? []) {
      map.set(m.id, { name: m.name, tagName: m.tagName });
    }
    return map;
  }, [metadata]);

  const skillNames = useMemo(() => {
    if (!metadata?.skills?.length) return [...DEFAULT_SKILL_NAMES];
    return [0, 1, 2, 3].map(
      (idx) => metadata.skills.find((s) => s.slot === idx)?.name ?? DEFAULT_SKILL_NAMES[idx]!,
    );
  }, [metadata]);

  const outcomeInfo = formatOutcomeLabel(hud.outcome);

  return (
    <div className="flex flex-1 flex-col gap-3">
      {/* Control Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border/80 bg-card/85 px-3 py-2.5 backdrop-blur-sm">
        <div className="flex flex-wrap items-center gap-2">
          <div
            role="group"
            aria-label="Simulation mode"
            className="inline-flex rounded-lg border border-border bg-muted/60 p-0.5"
          >
            <button
              type="button"
              onClick={() => handleRulesetChange(ArenaRuleset.ClassicArena)}
              className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                ruleset === ArenaRuleset.ClassicArena
                  ? "bg-primary text-primary-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              Classic Arena (5 Tiers)
            </button>
            <button
              type="button"
              onClick={() => handleRulesetChange(ArenaRuleset.CampaignStadium)}
              className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                ruleset === ArenaRuleset.CampaignStadium
                  ? "bg-primary text-primary-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              Area 1: Campaign Stadium
            </button>
          </div>

          <label className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
            <span className="hidden sm:inline">Archetype</span>
            <select
              aria-label="Singularity archetype"
              value={archetype}
              onChange={(e) => handleArchetypeChange(Number(e.target.value))}
              className="h-8 rounded-lg border border-border bg-background px-2.5 text-xs font-medium text-foreground outline-none focus:ring-2 focus:ring-ring"
            >
              {ARCHETYPE_SUMMARY.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name} ({a.tag})
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={handleToggleAutopilot}
            className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition-colors ${
              autopilot
                ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-400"
                : "border-border bg-background text-muted-foreground hover:text-foreground"
            }`}
          >
            <Bot aria-hidden="true" className="size-3.5" />
            <span>{autopilot ? "Autopilot: On" : "Autopilot: Off"}</span>
          </button>

          <button
            type="button"
            onClick={() => handleRestartMatch()}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border bg-background px-2.5 text-xs font-medium text-foreground transition-colors hover:bg-muted"
          >
            <RefreshCw aria-hidden="true" className="size-3.5" />
            <span>Restart</span>
          </button>

          <button
            type="button"
            onClick={handleRandomSeed}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border bg-background px-2.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            <Shuffle aria-hidden="true" className="size-3.5" />
            <span className="hidden sm:inline">New Seed</span>
          </button>

          <button
            type="button"
            onClick={() => setTelemetryOpen((v) => !v)}
            aria-expanded={telemetryOpen}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border bg-background px-2.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            <Activity aria-hidden="true" className="size-3.5" />
            <span>Telemetry</span>
            {telemetryOpen ? (
              <ChevronUp aria-hidden="true" className="size-3.5" />
            ) : (
              <ChevronDown aria-hidden="true" className="size-3.5" />
            )}
          </button>

          <button
            type="button"
            onClick={handleToggleFullscreen}
            aria-label={isFullscreen ? "Exit fullscreen" : "Enter fullscreen"}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-background text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            {isFullscreen ? (
              <Minimize2 aria-hidden="true" className="size-3.5" />
            ) : (
              <Maximize2 aria-hidden="true" className="size-3.5" />
            )}
          </button>
        </div>
      </div>

      {/* Collapsible Deterministic Sim Telemetry Strip */}
      {telemetryOpen ? (
        <section
          aria-label="Deterministic simulation telemetry"
          className="grid grid-cols-2 gap-2 rounded-xl border border-border bg-card/90 p-3 text-xs sm:grid-cols-4 lg:grid-cols-8"
        >
          <div className="rounded-lg border border-border/60 bg-background/60 px-2.5 py-1.5">
            <div className="text-[10px] uppercase tracking-wider text-muted-foreground">
              60 Hz Tick
            </div>
            <div className="mt-0.5 font-mono font-semibold tabular-nums">
              {hud.tick}
            </div>
          </div>

          <div className="rounded-lg border border-border/60 bg-background/60 px-2.5 py-1.5 sm:col-span-2 lg:col-span-1">
            <div className="flex items-center justify-between text-[10px] uppercase tracking-wider text-muted-foreground">
              <span>WorldSeed</span>
              <button
                type="button"
                onClick={handleCopySeed}
                aria-label="Copy world seed"
                className="text-muted-foreground hover:text-foreground"
              >
                {copiedSeed ? <Check className="size-3" /> : <Copy className="size-3" />}
              </button>
            </div>
            <form onSubmit={handleApplySeed} className="mt-0.5 flex items-center gap-1">
              <input
                aria-label="World seed"
                value={seedInput}
                onChange={(e) => setSeedInput(e.target.value)}
                className="w-full bg-transparent font-mono font-semibold tabular-nums outline-none"
              />
            </form>
          </div>

          <div className="rounded-lg border border-border/60 bg-background/60 px-2.5 py-1.5">
            <div className="text-[10px] uppercase tracking-wider text-muted-foreground">
              Tier (1-5)
            </div>
            <div className="mt-0.5 font-mono font-semibold">
              T{hud.tierIndex} · {currentTierMeta?.name ?? tierPalette.name}
            </div>
          </div>

          <div className="rounded-lg border border-border/60 bg-background/60 px-2.5 py-1.5">
            <div className="text-[10px] uppercase tracking-wider text-muted-foreground">
              Log10Mass
            </div>
            <div className="mt-0.5 font-mono font-semibold tabular-nums">
              {hud.playerMassLog10.toFixed(2)} ({formatMassLog10(hud.playerMassLog10)})
            </div>
          </div>

          <div className="rounded-lg border border-border/60 bg-background/60 px-2.5 py-1.5">
            <div className="text-[10px] uppercase tracking-wider text-muted-foreground">
              Live Entities
            </div>
            <div className="mt-0.5 font-mono font-semibold tabular-nums">
              {hud.bodyCount} bodies · {hud.attractorCount} wells
            </div>
          </div>

          <div className="rounded-lg border border-border/60 bg-background/60 px-2.5 py-1.5">
            <div className="text-[10px] uppercase tracking-wider text-muted-foreground">
              Sim Step (ms)
            </div>
            <div className="mt-0.5 font-mono font-semibold tabular-nums">
              {hud.simStepMs.toFixed(2)} ms
            </div>
          </div>

          <div className="rounded-lg border border-border/60 bg-background/60 px-2.5 py-1.5">
            <div className="text-[10px] uppercase tracking-wider text-muted-foreground">
              Ruleset
            </div>
            <div className="mt-0.5 truncate font-mono font-semibold">
              {formatRulesetLabel(hud.ruleset)}
            </div>
          </div>

          <div className="rounded-lg border border-border/60 bg-background/60 px-2.5 py-1.5">
            <div className="text-[10px] uppercase tracking-wider text-muted-foreground">
              Runtime
            </div>
            <div className="mt-0.5 font-mono font-semibold text-emerald-400">
              Accretion.Core (.NET 8 WASM)
            </div>
          </div>
        </section>
      ) : null}

      {/* Full-bleed Interactive Simulation Stage */}
      <div
        ref={stageContainerRef}
        className="relative min-h-[540px] flex-1 overflow-hidden rounded-xl border border-border bg-[#030711] shadow-lg sm:min-h-[620px]"
      >
        {wasmHandle ? (
          <AccretionCanvas
            wasmHandle={wasmHandle}
            metadata={metadata}
            matchEpoch={matchEpoch}
            buttonPulseRef={buttonPulseRef}
            onPlayerTakeover={handlePlayerTakeover}
            onHudUpdate={setHud}
          />
        ) : null}

        {/* Loading / Error State */}
        {!wasmHandle && !loadError ? (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-[#030711]/95 text-slate-200">
            <div className="size-8 animate-spin motion-reduce:animate-none rounded-full border-2 border-teal-400 border-t-transparent" />
            <p className="font-mono text-xs tracking-wide text-slate-300">
              Booting Accretion.Core (.NET 8 WebAssembly)…
            </p>
          </div>
        ) : null}

        {loadError ? (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-[#030711]/95 p-6 text-center text-slate-200">
            <AlertTriangle aria-hidden="true" className="size-8 text-rose-400" />
            <h2 className="text-base font-semibold">WASM Runtime Unavailable</h2>
            <p className="max-w-md text-xs text-slate-400">{loadError}</p>
          </div>
        ) : null}

        {/* Top-left Tier & Mass HUD Pill */}
        {wasmHandle ? (
          <div className="pointer-events-none absolute top-3 left-3 flex flex-col gap-1.5">
            <div className="flex items-center gap-2.5 rounded-lg border border-white/15 bg-slate-950/75 px-3 py-2 text-xs text-slate-100 backdrop-blur-md">
              <span
                className="inline-block size-2.5 rounded-full"
                style={{ backgroundColor: tierPalette.playerRim }}
              />
              <div>
                <div className="font-semibold tracking-tight">
                  Tier {hud.tierIndex}: {currentTierMeta?.name ?? tierPalette.name}
                </div>
                <div className="mt-0.5 flex items-center gap-2 font-mono text-[11px] text-slate-300">
                  <span>Lv {hud.playerLevel}</span>
                  <span>·</span>
                  <span>{formatMassLog10(hud.playerMassLog10)}</span>
                  <span>·</span>
                  <span>{hud.playerConsumedCount} devoured</span>
                </div>
              </div>
            </div>

            {hud.ruleset === ArenaRuleset.CampaignStadium ? (
              <div className="rounded-lg border border-emerald-400/25 bg-slate-950/75 px-3 py-1.5 font-mono text-[11px] text-emerald-300 backdrop-blur-md">
                {formatArea1Stage(hud.stage)}
                {hud.bioAnchorsRemaining > 0
                  ? ` (${hud.bioAnchorsRemaining} Bio-Anchors left)`
                  : ""}
              </div>
            ) : null}
          </div>
        ) : null}

        {/* Top-center Live AI Autopilot Pill */}
        {wasmHandle && hud.autopilotActive && hud.outcome === MatchOutcome.Ongoing ? (
          <div className="pointer-events-none absolute top-3 left-1/2 -translate-x-1/2">
            <div className="inline-flex items-center gap-2 rounded-full border border-emerald-400/35 bg-slate-950/80 px-3.5 py-1.5 text-xs font-medium text-emerald-300 shadow-md backdrop-blur-md">
              <span className="size-2 animate-pulse motion-reduce:animate-none rounded-full bg-emerald-400" />
              <span>AI Autopilot Active — Click or press any key to take control</span>
            </div>
          </div>
        ) : null}

        {/* Bottom-center Q/W/E/R Skill Bar */}
        {wasmHandle ? (
          <div className="pointer-events-none absolute inset-x-0 bottom-3 flex flex-col items-center gap-2 px-3">
            <div className="pointer-events-auto flex items-center gap-2 rounded-xl border border-white/15 bg-slate-950/80 p-1.5 backdrop-blur-md">
              {([0, 1, 2, 3] as const).map((slot) => {
                const cd = hud.cooldowns[slot] ?? 0;
                const maxCd = Math.max(1, hud.maxCooldowns[slot] ?? 1);
                const ready = cd <= 0;
                const ratio = ready ? 0 : Math.min(1, cd / maxCd);
                return (
                  <button
                    key={slot}
                    type="button"
                    onClick={() => handleTriggerSkill(slot)}
                    className={`relative flex min-w-[82px] flex-col items-start overflow-hidden rounded-lg border px-2.5 py-1.5 text-left transition-colors sm:min-w-[104px] ${
                      ready
                        ? "border-white/25 bg-white/10 text-white hover:bg-white/15"
                        : "border-white/10 bg-slate-900/80 text-slate-400"
                    }`}
                  >
                    {!ready ? (
                      <span
                        aria-hidden="true"
                        className="absolute inset-y-0 left-0 bg-teal-400/20"
                        style={{ width: `${Math.round((1 - ratio) * 100)}%` }}
                      />
                    ) : null}
                    <div className="relative flex w-full items-center justify-between gap-1">
                      <kbd className="rounded bg-black/50 px-1.5 py-0.5 font-mono text-[10px] font-bold text-teal-300">
                        {SKILL_KEY_LABELS[slot]}
                      </kbd>
                      <span className="font-mono text-[10px] tabular-nums">
                        {ready ? "READY" : `${(cd / 60).toFixed(1)}s`}
                      </span>
                    </div>
                    <span className="relative mt-1 truncate text-[11px] font-medium">
                      {skillNames[slot]}
                    </span>
                  </button>
                );
              })}
            </div>
            <div className="hidden text-[11px] text-slate-300/80 sm:block">
              Move: Click/Drag or WASD/Arrows · Zoom: Scroll · Lash: Space
            </div>
          </div>
        ) : null}

        {/* Mutation Draft Cards (1 / 2 / 3) */}
        {wasmHandle && hud.playerDraftOpen && !hud.autopilotActive ? (
          <div className="absolute inset-0 flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-xs">
            <div className="w-full max-w-2xl rounded-2xl border border-teal-400/35 bg-slate-950/95 p-5 text-slate-100 shadow-2xl">
              <div className="flex items-center justify-between gap-2">
                <div className="inline-flex items-center gap-2 text-sm font-semibold text-teal-300">
                  <Sparkles aria-hidden="true" className="size-4" />
                  <span>Evolution Mutation Draft (Lv {hud.playerLevel})</span>
                </div>
                <span className="font-mono text-xs text-slate-400">
                  Press 1, 2, or 3 to select
                </span>
              </div>
              <div className="mt-4 grid gap-3 sm:grid-cols-3">
                {([0, 1, 2] as const).map((idx) => {
                  const mutId = hud.draftChoices[idx] ?? -1;
                  const mut = mutationById.get(mutId);
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => handlePickDraft(idx)}
                      className="flex flex-col items-start rounded-xl border border-white/15 bg-white/5 p-3.5 text-left transition-colors hover:border-teal-400/60 hover:bg-teal-400/10"
                    >
                      <div className="flex w-full items-center justify-between">
                        <kbd className="rounded bg-teal-400/20 px-1.5 py-0.5 font-mono text-xs font-bold text-teal-300">
                          {idx + 1}
                        </kbd>
                        <span className="rounded-full border border-white/15 px-2 py-0.5 text-[10px] uppercase tracking-wider text-slate-300">
                          {mut?.tagName ?? "Mutation"}
                        </span>
                      </div>
                      <div className="mt-2.5 text-sm font-semibold text-white">
                        {mut?.name ?? `Mutation #${mutId}`}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        ) : null}

        {/* Victory / Collapse Outcome Overlay */}
        {wasmHandle && hud.outcome !== MatchOutcome.Ongoing ? (
          <div className="absolute inset-0 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm">
            <div className="w-full max-w-md rounded-2xl border border-white/15 bg-slate-950/95 p-6 text-center text-slate-100 shadow-2xl">
              <div className="mx-auto flex size-12 items-center justify-center rounded-full bg-white/10">
                {outcomeInfo.victory ? (
                  <Trophy aria-hidden="true" className="size-6 text-amber-400" />
                ) : (
                  <AlertTriangle aria-hidden="true" className="size-6 text-rose-400" />
                )}
              </div>
              <h2 className="mt-3 text-xl font-bold tracking-tight">
                {outcomeInfo.title}
              </h2>
              <p className="mt-1.5 font-mono text-xs text-slate-400">
                Tick {hud.tick} · Tier {hud.tierIndex} · {formatMassLog10(hud.playerMassLog10)} ·{" "}
                {hud.playerConsumedCount} devoured
              </p>
              <div className="mt-5 flex justify-center gap-2">
                <button
                  type="button"
                  onClick={() => handleRestartMatch()}
                  className="inline-flex h-10 items-center gap-2 rounded-lg bg-teal-400 px-4 text-sm font-semibold text-slate-950 transition-opacity hover:opacity-90"
                >
                  <RefreshCw aria-hidden="true" className="size-4" />
                  <span>Play Again</span>
                </button>
              </div>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
