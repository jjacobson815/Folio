import { describe, expect, it, vi } from "vitest";
import { afterJobDialogPaint } from "./job-editor";

function harness() {
  let next = 0;
  const frames = new Map<number, FrameRequestCallback>();
  const tasks = new Map<number, () => void>();
  const scheduler = {
    frame: (callback: FrameRequestCallback) => { const id = ++next; frames.set(id, callback); return id; },
    cancelFrame: (id: number) => { frames.delete(id); },
    defer: (callback: () => void) => { const id = ++next; tasks.set(id, callback); return id; },
    cancelDeferred: (id: number) => { tasks.delete(id); },
  };
  const frame = () => { const entries = [...frames]; frames.clear(); entries.forEach(([, cb]) => cb(0)); };
  const task = () => { const entries = [...tasks]; tasks.clear(); entries.forEach(([, cb]) => cb()); };
  return { scheduler, frame, task, frames, tasks };
}

describe("D117 defer optional move validation until after the dialog paints", () => {
  it("waits for two frames then a separate task", () => {
    const h = harness(), check = vi.fn();
    const cleanup = afterJobDialogPaint(check, h.scheduler);
    expect(check).not.toHaveBeenCalled();
    h.frame(); h.task();
    expect(check).not.toHaveBeenCalled();
    h.frame();
    expect(check).not.toHaveBeenCalled();
    h.task();
    expect(check).toHaveBeenCalledTimes(1);
    cleanup(); h.frame(); h.task();
    expect(check).toHaveBeenCalledTimes(1);
  });

  it.each([0,1,2])("cancel at stage %s prevents any stale callback", stage => {
    const h = harness(), check = vi.fn();
    const cleanup = afterJobDialogPaint(check, h.scheduler);
    for (let i=0;i<stage;i++) h.frame();
    // Simulate callbacks already queued by the browser as well as canceled IDs.
    const oldFrames = [...h.frames.values()], oldTasks = [...h.tasks.values()];
    cleanup();
    oldFrames.forEach(cb=>cb(0));
    oldTasks.forEach(cb=>cb());
    h.frame(); h.task();
    expect(check).not.toHaveBeenCalled();
  });
});
