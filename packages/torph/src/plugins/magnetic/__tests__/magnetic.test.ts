// @vitest-environment happy-dom
import { afterEach, expect, it, vi } from "vitest";
import { magnetic, type MagneticOptions } from "..";

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function fixture(options: MagneticOptions = {}) {
  const root = document.createElement("span");
  root.innerHTML = "<span torph-item>A</span><span torph-item>B</span>";
  const box = root.firstElementChild as HTMLElement;
  const second = root.lastElementChild as HTMLElement;
  const read = vi
    .spyOn(box, "getBoundingClientRect")
    .mockReturnValue(new DOMRect(0, 0, 20, 20));
  vi.spyOn(second, "getBoundingClientRect").mockReturnValue(
    new DOMRect(200, 0, 20, 20),
  );
  const stop = new AbortController();
  const frames = new Map<number, FrameRequestCallback>();
  let id = 0;
  vi.stubGlobal("requestAnimationFrame", (fn: FrameRequestCallback) => {
    frames.set(++id, fn);
    return id;
  });
  vi.stubGlobal("cancelAnimationFrame", (key: number) => frames.delete(key));
  magnetic({ radius: 100, strength: 20, ...options }).atRest!(root, {
    frame: { a: 1, b: 0, c: 0, d: 1 },
    duration: 400,
    ease: "linear",
    signal: stop.signal,
  });
  const move = (x: number, type = "pointermove", pointerType = "mouse") =>
    root.dispatchEvent(
      new PointerEvent(type, {
        isPrimary: true,
        pointerType,
        pointerId: 1,
        clientX: x + 10,
        clientY: 10,
      }),
    );
  const draw = () => {
    frames.forEach((fn) => fn(0));
    frames.clear();
    return (
      parseFloat(box.style.getPropertyValue("--torph-magnetic-offset")) || 0
    );
  };
  return { root, box, second, read, frames, move, draw, stop };
}

it.each(["attract", "repel"] as const)(
  "bounds %s by distance and maximum travel",
  (mode) => {
    const { move, draw, read, stop, second, box } = fixture({ mode });
    move(25);
    expect(draw()).toBeCloseTo(mode === "repel" ? -19.11 : 19.11, 1);
    expect(second.style.length).toBe(0);
    for (const x of [0, 110, 111, -110]) {
      move(x);
      expect(draw()).toBe(0);
      expect(box.style.cssText).not.toContain("NaN");
    }
    expect(read).toHaveBeenCalledTimes(1);
    stop.abort();
  },
);
it("draws the latest point once per frame and releases touch", () => {
  const { move, draw, frames, stop } = fixture();
  for (let i = 0; i < 100; i++) move(i % 2 ? -40 : 40);
  expect(frames.size).toBe(1);
  expect(draw()).toBeLessThan(0);
  for (const end of ["pointerup", "pointercancel", "pointerleave"]) {
    move(40, "pointerdown", "touch");
    expect(draw()).toBeGreaterThan(0);
    move(40, end, "touch");
    expect(draw()).toBe(0);
  }
  stop.abort();
});
it("cleans up on blur and abort, including pending frames", () => {
  const { move, draw, frames, root, stop } = fixture();
  move(25);
  expect(draw()).toBeGreaterThan(0);
  window.dispatchEvent(new Event("blur"));
  expect(draw()).toBe(0);
  move(25);
  stop.abort();
  move(25);
  expect(frames.size).toBe(0);
  expect(root.hasAttribute("torph-magnetic")).toBe(false);
  expect(root.style.length).toBe(0);
});
it.each([0, -1, Infinity, NaN])("ignores invalid radius %s", (radius) => {
  const { move, frames, stop } = fixture({ radius });
  move(40);
  expect(frames.size).toBe(0);
  stop.abort();
});

it.each(["attract", "repel"] as const)("limits crowding in %s mode", (mode) => {
  const { move, draw, second, stop } = fixture({ mode });
  vi.mocked(second.getBoundingClientRect).mockReturnValue(
    new DOMRect(20, 0, 20, 20),
  );
  move(mode === "attract" ? 10 : -45);
  const a = draw();
  const b =
    parseFloat(second.style.getPropertyValue("--torph-magnetic-offset")) || 0;
  expect(a).toBeGreaterThan(0);
  expect(a - b).toBeLessThanOrEqual(3.601);
  expect(b).toBeLessThan(a);
  stop.abort();
});

it.each(["attract", "repel"] as const)(
  "reaches all four edges and respects rounded corners in %s mode",
  (mode) => {
    const { root, box, read, draw, stop } = fixture({ mode, radius: 40 });
    read.mockReturnValue(new DOMRect(0, 0, 140, 180));
    const sign = mode === "repel" ? -1 : 1;
    for (const [x, y, tx, ty] of [
      [-20, 90, -11.25, 0],
      [160, 90, 11.25, 0],
      [70, -20, 0, -11.25],
      [70, 200, 0, 11.25],
      [164, 212, 0, 0],
      [171, 211, 0, 0],
      [70, 90, 0, 0],
    ] as const) {
      root.dispatchEvent(
        new PointerEvent("pointermove", {
          isPrimary: true,
          clientX: x,
          clientY: y,
        }),
      );
      draw();
      const [dx, dy] = (
        box.style.getPropertyValue("--torph-magnetic-offset") || "0 0"
      )
        .split(" ")
        .map(parseFloat);
      expect(dx).toBeCloseTo(tx * sign);
      expect(dy).toBeCloseTo(ty * sign);
    }
    expect(read).toHaveBeenCalledTimes(1);
    stop.abort();
  },
);
