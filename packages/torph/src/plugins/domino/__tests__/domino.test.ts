import { expect, it, vi } from "vitest";
import { domino } from "..";

function schedule(
  widths: number[],
  direction: "auto" | "left" | "right" = "auto",
  rtl = false,
  entering = false,
  rows: number[] = [],
) {
  const plugin = domino({ direction });
  const controller = new AbortController();
  const cancel = vi.fn();
  const boxes = widths.map(() => ({ style: { opacity: "" } }) as HTMLElement);
  let x = 0;
  const rects = widths.map((width, index) => {
    const rect = {
      left: x,
      width,
      height: 100,
      top: rows[index] ?? 0,
    } as DOMRect;
    x += width;
    return rect;
  });
  const commands: {
    index: number;
    delay: number;
    duration: number;
    frames: Keyframe[];
  }[] = [];
  plugin.runs![entering ? "enter" : "exit"]!(boxes, {
    rects,
    from: boxes.map(() => undefined),
    state: { cap: 0.7, rtl, interrupted: false },
    duration: 400,
    ease: "linear",
    line: { height: 100, clear: 100 },
    signal: controller.signal,
    animate(el, frames, options) {
      commands.push({
        index: boxes.indexOf(el),
        delay: Number(options?.delay),
        duration: Number(options?.duration),
        frames: frames as Keyframe[],
      });
      return { cancel } as unknown as Animation;
    },
  });
  return { commands, controller, cancel };
}

it("tips the i sooner after W than W after i", () => {
  const wi = schedule([90, 20, 20]).commands;
  const iw = schedule([20, 90, 20]).commands;
  expect(wi[1]!.delay).toBeLessThan(iw[1]!.delay);
  expect(wi[2]!.delay).toBeGreaterThan(wi[1]!.delay);
});
it("respects direction overrides and RTL", () => {
  expect(
    schedule([20, 30, 40], "auto", true).commands.map((c) => c.index),
  ).toEqual([2, 1, 0]);
  expect(schedule([20, 30, 40], "right", true).commands[0]!.index).toBe(0);
  expect(
    schedule([20, 30, 40], "left").commands[0]!.frames.at(-1)?.transform,
  ).toBe("rotate(-82deg)");
});
it.each([true, false])("bounds long lines, entering %s", (entering) => {
  const { commands } = schedule(Array(100).fill(60), "auto", false, entering);
  expect(commands).toHaveLength(100);
  expect(
    commands.every(
      (c) => c.delay >= 0 && c.duration > 0 && c.delay + c.duration <= 400.001,
    ),
  ).toBe(true);
});
it("handles zero width and unreachable neighbours", () => {
  const { commands } = schedule([0, 0, 500, 40]);
  expect(commands.every((c) => Number.isFinite(c.delay))).toBe(true);
});
it("stops a departing chain on interruption", () => {
  const { controller, cancel } = schedule([70, 20, 20]);
  controller.abort();
  expect(cancel).toHaveBeenCalledTimes(3);
});
it("keeps grapheme clusters, spaces and newlines intact", () => {
  let id = 0;
  const parts = domino().whole!("ii 👩‍💻\nA", {
    locale: "en",
    previous: [],
    id: () => String(++id),
  })!;
  expect(parts.map((p) => p.string)).toEqual([
    "i",
    "i",
    "\u00a0",
    "👩‍💻",
    "\n",
    "A",
  ]);
  expect(new Set(parts.map((p) => p.id)).size).toBe(parts.length);
});

it("starts each arriving line independently", () => {
  const { commands } = schedule(
    [30, 60, 30, 60],
    "auto",
    false,
    true,
    [0, 0, 100, 100],
  );
  expect(commands[0]!.delay).toBe(commands[2]!.delay);
  expect(commands[1]!.delay).toBeGreaterThan(commands[0]!.delay);
  expect(commands[1]!.delay).toBe(commands[3]!.delay);
});
it("anchors the contact frame at the next start with the supplied easing", () => {
  const { commands } = schedule([90, 20, 20]);
  const first = commands[0]!;
  expect(first.frames[0]!.easing).toBe("linear");
  expect(first.frames[1]!.easing).toBe("linear");
  expect(Number(first.frames[1]!.offset) * first.duration).toBeCloseTo(
    commands[1]!.delay,
  );
});
