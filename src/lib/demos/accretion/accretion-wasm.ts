import type { StaticMatchMetadata } from "./accretion-helpers";
import { SNAPSHOT_TOTAL_WORDS } from "./snapshot-reader";

export interface WebSimBridgeExports {
  InitMatch(
    worldSeed: number,
    ruleset: number,
    archetype: number,
    rivalCount: number,
    autopilot: boolean,
  ): void;
  SetAutopilot(enabled: boolean): void;
  SetInput(
    moveX: number,
    moveY: number,
    aimX: number,
    aimY: number,
    buttons: number,
  ): void;
  Step(ticks: number): number;
  WriteFrameSnapshot(): number;
  GetSnapshotBufferPtr(): number;
  GetSnapshotBufferWordLength(): number;
  GetSnapshotBufferByteLength(): number;
  CopyFrameSnapshotTo(destination: Int32Array): number;
  GetStaticMetadataJson(): string;
}

interface DotnetRuntime {
  getAssemblyExports(assemblyName: string): Promise<{
    Accretion?: {
      WebWasm?: {
        WebSimBridge?: WebSimBridgeExports;
      };
    };
  }>;
  localHeapViewI32(): Int32Array;
  localHeapViewF32(): Float32Array;
}

interface DotnetBuilder {
  withConfigSrc(src: string): DotnetBuilder;
  create(): Promise<DotnetRuntime>;
}

interface DotnetModule {
  dotnet: DotnetBuilder;
}

export interface SnapshotMemoryViews {
  i32: Int32Array;
  f32: Float32Array;
  wordStart: number;
  wordLength: number;
}

export interface AccretionWasmHandle {
  readonly bridge: WebSimBridgeExports;
  initMatch(
    worldSeed: number,
    ruleset: number,
    archetype: number,
    rivalCount: number,
    autopilot: boolean,
  ): StaticMatchMetadata;
  setAutopilot(enabled: boolean): void;
  setInput(
    moveX: number,
    moveY: number,
    aimX: number,
    aimY: number,
    buttons: number,
  ): void;
  step(ticks: number): number;
  writeAndGetSnapshotViews(): SnapshotMemoryViews;
  dispose(): void;
}

const WASM_ENTRY_PATH = "/demos/accretion/wasm/_framework/dotnet.js";
const WASM_BOOT_CONFIG_PATH = "/demos/accretion/wasm/_framework/blazor.boot.json";
const ASSEMBLY_NAME = "Accretion.WebWasm";

interface CachedVm {
  runtime: DotnetRuntime;
  bridge: WebSimBridgeExports;
  snapshotPtr: number;
  wordLength: number;
  cachedI32: Int32Array;
  cachedF32: Float32Array;
}

let vmLoadPromise: Promise<CachedVm> | null = null;

async function loadDotnetVm(): Promise<CachedVm> {
  if (typeof window === "undefined") {
    throw new Error("Accretion WASM runtime can only be initialized in a browser.");
  }
  if (typeof WebAssembly !== "object") {
    throw new Error("WebAssembly is not supported in this browser.");
  }

  const entryUrl = new URL(WASM_ENTRY_PATH, window.location.origin).href;
  const bootConfigUrl = new URL(WASM_BOOT_CONFIG_PATH, window.location.origin).href;

  // Dynamic URL + webpackIgnore prevents Next.js/Turbopack from bundling public/_framework assets.
  const dotnetModule = (await import(
    /* webpackIgnore: true */ entryUrl
  )) as Partial<DotnetModule>;

  if (!dotnetModule?.dotnet) {
    throw new Error("Invalid .NET WASM entry module: missing `dotnet` builder export.");
  }

  const runtime = await dotnetModule.dotnet
    .withConfigSrc(bootConfigUrl)
    .create();

  const exportsRoot = await runtime.getAssemblyExports(ASSEMBLY_NAME);
  const bridge = exportsRoot.Accretion?.WebWasm?.WebSimBridge;
  if (!bridge) {
    throw new Error(
      `Missing [JSExport] bindings at ${ASSEMBLY_NAME}.Accretion.WebWasm.WebSimBridge.`,
    );
  }

  const snapshotPtr = bridge.GetSnapshotBufferPtr();
  const wordLength = bridge.GetSnapshotBufferWordLength() || SNAPSHOT_TOTAL_WORDS;

  return {
    runtime,
    bridge,
    snapshotPtr,
    wordLength,
    cachedI32: runtime.localHeapViewI32(),
    cachedF32: runtime.localHeapViewF32(),
  };
}

function getOrLoadVm(): Promise<CachedVm> {
  if (!vmLoadPromise) {
    vmLoadPromise = loadDotnetVm().catch((err: unknown) => {
      // Clear cached failed promise so user can retry loading.
      vmLoadPromise = null;
      throw err;
    });
  }
  return vmLoadPromise;
}

/**
 * Loads the single-threaded .NET 8 WebAssembly runtime and binds `WebSimBridge`.
 * Reuses the underlying Mono WASM singleton safely across React mounts/remounts.
 */
export async function loadAccretionWasm(): Promise<AccretionWasmHandle> {
  const vm = await getOrLoadVm();
  let disposed = false;

  const viewsOut: SnapshotMemoryViews = {
    i32: vm.cachedI32,
    f32: vm.cachedF32,
    wordStart: vm.snapshotPtr >>> 2,
    wordLength: vm.wordLength,
  };

  function ensureFreshHeapViews(): void {
    // WebAssembly.Memory.grow() detaches prior TypedArray buffers; refresh only when detached.
    if (vm.cachedI32.buffer.byteLength === 0 || vm.cachedF32.buffer.byteLength === 0) {
      vm.cachedI32 = vm.runtime.localHeapViewI32();
      vm.cachedF32 = vm.runtime.localHeapViewF32();
    }
    viewsOut.i32 = vm.cachedI32;
    viewsOut.f32 = vm.cachedF32;
    viewsOut.wordStart = vm.snapshotPtr >>> 2;
  }

  return {
    bridge: vm.bridge,
    initMatch(worldSeed, ruleset, archetype, rivalCount, autopilot) {
      if (disposed) {
        throw new Error("Accretion WASM handle was disposed.");
      }
      vm.bridge.InitMatch(worldSeed, ruleset, archetype, rivalCount, autopilot);
      vm.snapshotPtr = vm.bridge.GetSnapshotBufferPtr();
      const json = vm.bridge.GetStaticMetadataJson();
      return JSON.parse(json) as StaticMatchMetadata;
    },
    setAutopilot(enabled) {
      if (disposed) return;
      vm.bridge.SetAutopilot(enabled);
    },
    setInput(moveX, moveY, aimX, aimY, buttons) {
      if (disposed) return;
      vm.bridge.SetInput(moveX, moveY, aimX, aimY, buttons);
    },
    step(ticks) {
      if (disposed) return 0;
      return vm.bridge.Step(ticks);
    },
    writeAndGetSnapshotViews() {
      vm.bridge.WriteFrameSnapshot();
      ensureFreshHeapViews();
      return viewsOut;
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      try {
        vm.bridge.SetInput(0, 0, 0, 0, 0);
        vm.bridge.SetAutopilot(false);
      } catch {
        // Ignore cleanup errors if runtime never finished initializing
      }
    },
  };
}
