import { afterEach, describe, expect, it, vi } from "vitest";
import { downloadText } from "./download";

afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

describe("browser file request", () => {
  it("cleans up the temporary anchor and URL even if clicking throws", () => {
    const anchor = { href: "", download: "", click: vi.fn(() => { throw Error("blocked"); }), remove: vi.fn() };
    const create = vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:synthetic");
    const revoke = vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});
    const append = vi.fn();
    const schedule = vi.fn((callback: () => void, _delay: number) => { void callback; void _delay; return 1; });
    vi.stubGlobal("document", { body: { append }, createElement: () => anchor });
    vi.stubGlobal("window", { setTimeout: schedule });
    expect(() => downloadText("example.html", "<html></html>", "text/html")).toThrow("blocked");
    expect(create).toHaveBeenCalledOnce();
    expect(append).toHaveBeenCalledWith(anchor);
    expect(anchor.remove).toHaveBeenCalledOnce();
    expect(schedule).toHaveBeenCalledWith(expect.any(Function), 60_000);
    schedule.mock.calls[0]![0]();
    expect(revoke).toHaveBeenCalledWith("blob:synthetic");
  });
});
