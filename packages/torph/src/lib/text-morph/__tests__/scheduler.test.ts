// @vitest-environment happy-dom
import { it, expect, vi, afterEach, beforeEach } from "vitest";
import { scheduleFrame, cancelFrame, TextMorph } from "../../../index";
import { scramble } from "../../../plugins/scramble";
const frames = new Map<number, FrameRequestCallback>();
let id = 0;
function advance() {
  for (const [key, fn] of [...frames]) {
    frames.delete(key);
    fn(25);
  }
}
beforeEach(() => {
  vi.spyOn(document, "visibilityState", "get").mockReturnValue("visible");
  vi.stubGlobal("requestAnimationFrame", (fn: FrameRequestCallback) => {
    frames.set(id, fn);
    return id++;
  });
  vi.stubGlobal("cancelAnimationFrame", (n: number) => frames.delete(n));
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  document.body.replaceChildren();
  frames.clear();
});
it("deduplicates work and isolates callbacks queued while drawing", () => {
  const next = vi.fn(),
    skip = vi.fn();
  const first = vi.fn(() => {
    cancelFrame(skip);
    scheduleFrame(next);
  });
  scheduleFrame(first);
  scheduleFrame(first);
  scheduleFrame(skip);
  expect(frames.size).toBe(1);
  advance();
  expect(first).toHaveBeenCalledExactlyOnceWith(25);
  expect(skip).not.toHaveBeenCalled();
  expect(next).not.toHaveBeenCalled();
  advance();
  expect(next).toHaveBeenCalledOnce();
  expect(frames.size).toBe(0);
});
it("shares the clock across labels and plugin work and stops on teardown", async () => {
  const labels = Array.from({ length: 8 }, () => {
    const element = document.createElement("span");
    document.body.append(element);
    const m = new TextMorph({ element, plugins: [scramble()] });
    m.update("ABCD");
    m.update("EFGH");
    return m;
  });
  const plugin = vi.fn();
  scheduleFrame(plugin);
  expect(frames.size).toBe(1);
  advance();
  await Promise.resolve();
  expect(plugin).toHaveBeenCalledOnce();
  expect(frames.size).toBe(1);
  for (const label of labels) label.destroy();
  expect(frames.size).toBe(0);
});
it("cancels the last native frame without touching other work", () => {
  const f = vi.fn(),
    g = vi.fn();
  scheduleFrame(f);
  scheduleFrame(g);
  cancelFrame(f);
  expect(frames.size).toBe(1);
  cancelFrame(g);
  expect(frames.size).toBe(0);
});

it("keeps a single visibility listener for a whole burst", () => {
  const add = vi.spyOn(document, "addEventListener");
  const remove = vi.spyOn(document, "removeEventListener");
  let ticks = 0;
  function draw() {
    if (++ticks < 4) scheduleFrame(draw);
  }
  scheduleFrame(draw);
  for (let i = 0; i < 4; i++) advance();
  expect(ticks).toBe(4);
  expect(
    add.mock.calls.filter(([name]) => name === "visibilitychange"),
  ).toHaveLength(1);
  expect(
    remove.mock.calls.filter(([name]) => name === "visibilitychange"),
  ).toHaveLength(1);
  expect(frames.size).toBe(0);
});

it("doesn't request a native frame for work withdrawn during dispatch", () => {
  const request = vi.spyOn(globalThis, "requestAnimationFrame");
  const later = vi.fn();
  scheduleFrame(() => scheduleFrame(later));
  scheduleFrame(() => cancelFrame(later));
  advance();
  expect(request).toHaveBeenCalledOnce();
  expect(frames.size).toBe(0);
});

it("can cancel a repeating task without cancelling its neighbour", () => {
  const second = vi.fn();
  function repeat() {
    scheduleFrame(repeat);
  }
  scheduleFrame(repeat);
  scheduleFrame(() => {
    cancelFrame(repeat);
    scheduleFrame(second);
  });
  advance();
  advance();
  expect(second).toHaveBeenCalledOnce();
  expect(frames.size).toBe(0);
});
