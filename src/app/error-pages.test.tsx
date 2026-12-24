import { describe, expect, it, vi, afterEach } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { headers } from "next/headers";
import NotFound from "./not-found";
import WorkspaceError from "./error";

vi.mock("next/headers", () => ({ headers: vi.fn() }));
vi.mock("react", async importOriginal => {
  const actual = await importOriginal<typeof import("react")>();
  return { ...actual, useSyncExternalStore: (_subscribe: unknown, getSnapshot: () => boolean) => getSnapshot() };
});

afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); vi.clearAllMocks(); });

describe("Folio error recovery", () => {
  it.each([["folio.example", true], ["portal.example", false]])("renders not-found links for %s", async (host, product) => {
    vi.stubEnv("NEXT_PUBLIC_FOLIO_HOST", "folio.example");
    // An untrusted product marker on the other host must not select product content.
    vi.mocked(headers).mockResolvedValue(new Headers({ host, "x-folio-product-host": "folio.example" }) as Awaited<ReturnType<typeof headers>>);
    const output = renderToStaticMarkup(await NotFound());
    expect(output).toContain("Page not found");
    expect(output).toContain('href="/"');
    expect(output.includes('href="/create"')).toBe(product);
    expect(output.includes("Folio home")).toBe(product);
    expect(output.includes("Return home")).toBe(!product);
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
