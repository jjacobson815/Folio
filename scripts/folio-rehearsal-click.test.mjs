import { describe, expect, it } from "vitest";
import { runInNewContext } from "node:vm";
import { clickPointExpression, requireClickPoint } from "./folio-rehearsal-click.mjs";

describe("rehearsal click preparation", () => {
  it("waits two rendered frames before reading the current rectangle and accepts a child hit", async () => {
    let frames = 0;
    const child = { tagName: "SPAN" };
    const target = {
      scrollIntoView: () => {},
      isConnected: true,
      getBoundingClientRect: () => ({ x: frames * 10, y: 40, width: 20, height: 10 }),
      contains: hit => hit === child,
    };
    const point = await runInNewContext(clickPointExpression("target"), {
      target, requestAnimationFrame: cb => { frames++; cb(); },
      document: { readyState: "complete", elementFromPoint: (x,y) => x === 30 && y === 45 ? child : null },
    });
    expect(frames).toBe(2);
    expect(requireClickPoint(point,"target")).toEqual([30,45]);
  });

  it("does not measure until stylesheets and the rest of the page have loaded", async () => {
    const page = { readyState: "loading", elementFromPoint: () => target };
    const target = {
      scrollIntoView: () => expect(page.readyState).toBe("complete"),
      isConnected: true,
      getBoundingClientRect: () => ({ x: 10, y: page.readyState === "complete" ? 40 : 900, width: 20, height: 10 }),
      contains: hit => hit === target,
    };
    setTimeout(() => { page.readyState = "complete"; }, 40);
    const point = await runInNewContext(clickPointExpression("target"), {
      target, document: page, Date, setTimeout, requestAnimationFrame: cb => cb(),
    });
    expect(requireClickPoint(point,"target")).toEqual([20,45]);
  });

  it("looks again while a menu is still opening, without clicking", async () => {
    let looks = 0;
    const target = {
      scrollIntoView: () => {},
      isConnected: true,
      getBoundingClientRect: () => ({ x: 10, y: 40, width: 20, height: 10 }),
      contains: hit => hit === target,
    };
    const point = await runInNewContext(clickPointExpression("target"), {
      target, Date, setTimeout, requestAnimationFrame: cb => cb(),
      document: { readyState: "complete", elementFromPoint: () => ++looks < 3 ? { tagName: "HTML" } : target },
    });
    expect(looks).toBe(3);
    expect(requireClickPoint(point,"target")).toEqual([20,45]);
  });

  it.each(["covered", "detached", "hidden"])("refuses %s target without producing a click", async reason => {
    const target = {
      scrollIntoView: () => {},
      isConnected: reason !== "detached",
      getBoundingClientRect: () => ({ x: 10, y: 10, width: reason === "hidden" ? 0 : 10, height: 10 }),
      contains: hit => hit === target,
    };
    const point = await runInNewContext(clickPointExpression("target", 0), {
      target, requestAnimationFrame: cb => cb(),
      document: { readyState: "complete", elementFromPoint: () => reason === "covered" ? { tagName: "DIV", id: "overlay" } : target },
    });
    expect(() => requireClickPoint(point,"target")).toThrow("Rehearsal click target not ready");
  });
  it("rejects missing and invalid coordinates rather than falling back", () => {
    for (const point of [null, {ok:true,x:NaN,y:1}, {ok:true,x:1,y:Infinity}, {ok:false,x:1,y:2}]) {
      expect(() => requireClickPoint(point,"target")).toThrow();
    }
  });
});
