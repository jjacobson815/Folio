import { describe, expect, it, vi, afterEach } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import NotFound from "./not-found";
import WorkspaceError from "./error";

vi.mock("react", async importOriginal => {
  const actual = await importOriginal<typeof import("react")>();
  return { ...actual, useSyncExternalStore: (_subscribe: unknown, getSnapshot: () => boolean, getServerSnapshot: () => boolean) => typeof window === "undefined" ? getServerSnapshot() : getSnapshot() };
});

afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); vi.clearAllMocks(); });

describe("Folio error recovery", () => {
  it("renders a neutral static fallback without a browser or request", () => {
    vi.stubEnv("NEXT_PUBLIC_FOLIO_HOST", "folio.example");
    vi.stubGlobal("window", undefined);
    const output = renderToStaticMarkup(<NotFound />);
    expect(output).toContain("Page not found");
    expect(output).toContain("Return home");
    expect(output).not.toContain("Folio home");
    expect(output).not.toContain('href="/create"');
  });
  it.each(["folio.example", "portal.example"])("keeps the application fallback neutral on %s", host => {
    vi.stubEnv("NEXT_PUBLIC_FOLIO_HOST", "folio.example");
    vi.stubGlobal("window", { location: { host } });
    const output = renderToStaticMarkup(<NotFound />);
    expect(output).toContain("Page not found");
    expect(output).toContain('href="/"');
    expect(output).not.toContain('href="/create"');
    expect(output).toContain("Return home");
  });
  it.each([["folio.example", true], ["portal.example", false]])("renders error boundary for %s without unsafe storage claim", (host, product) => {
    vi.stubEnv("NEXT_PUBLIC_FOLIO_HOST", "folio.example");
    vi.stubGlobal("window", { location: { host } });
    const output = renderToStaticMarkup(<WorkspaceError error={new Error("private debug text")} retry={() => {}} />);
    expect(output).toContain("Try again");
    expect(output).toContain('href="/"');
    expect(output.includes('href="/create"')).toBe(product);
    expect(output.includes("Folio home")).toBe(product);
    expect(output.includes("may not have been saved")).toBe(product);
    expect(output).not.toContain("kept in this browser");
    expect(output).not.toContain("private debug text");
  });
});
