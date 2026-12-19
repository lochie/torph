import { flights, stops } from "../motion";
import { contact, reveal, routes } from "../routes";
import { describe, it, expect } from "vitest";
import { ranges, changed } from "../layout";
describe("reflow", () => {
  it("tracks repeated words by their offsets", () => {
    expect(ranges("red red")).toEqual([
      { start: 0, end: 3, text: "red" },
      { start: 4, end: 7, text: "red" },
    ]);
  });
  it("keeps Unicode offsets valid for a DOM range", () => {
    const text = "  👩‍🚀\t\nCafé  مرحبا";
    const parts = ranges(text);
    expect(parts.map((p) => text.slice(p.start, p.end))).toEqual([
      "👩‍🚀",
      "Café",
      "مرحبا",
    ]);
  });
  it("ignores empty and oversized blocks", () => {
    expect(ranges("  \n")).toEqual([]);
    expect(ranges("x ".repeat(256))).toHaveLength(256);
    expect(ranges("x ".repeat(257))).toEqual([]);
  });
  it("detects line and size changes without chasing subpixel drift", () => {
    const layout = (x: number, y: number, width = 20) => ({
      text: "Hi",
      words: [{ text: "Hi", x, y, width, height: 20 }],
    });
    expect(changed(layout(0, 0), layout(0.01, 0))).toBe(false);
    expect(changed(layout(0, 0), layout(0, 20))).toBe(true);
    expect(changed(layout(0, 0), layout(0, 0, 24))).toBe(true);
  });
});

describe("reflow paths", () => {
  const free = { enter: 1, leave: 0 };
  const word = (x: number, y = 0, width = 10) => ({
    x,
    y,
    width,
    height: 10,
    text: "a",
  });
  it("finds a crossing between frames even when the words change size", () => {
    const hit = contact(word(0), word(10000, 0, 20), word(5010), word(5010));
    expect(hit!.enter).toBeLessThan(0.501);
    expect(hit!.leave).toBeCloseTo(0.502, 5);
  });
  it("keeps adjacent and parallel paths visible", () => {
    expect(
      routes(
        [word(10), word(0), word(0, 10)],
        [word(20), word(10), word(30, 10)],
        [1, 1, 1],
      ),
    ).toEqual([free, free, free]);
  });
  it("keeps a stationary neighbour visible until the traveller clears it", () => {
    expect(routes([word(0), word(20)], [word(40), word(20)], [1, 1])).toEqual([
      { enter: 0.25, leave: 0.75 },
      free,
    ]);
  });
  it("resumes a hidden word mid-crossing without revealing it early", () => {
    expect(routes([word(20), word(20)], [word(20), word(40)], [0, 1])).toEqual([
      { enter: 0, leave: 0.5 },
      free,
    ]);
  });
  it("finds space for two hidden words between occupied rows on a mode switch", () => {
    const words = [word(0), word(0, 4), word(1, 5), word(0, 11), word(60, 11)];
    const original = words.map((w) => ({ ...w }));
    const opacity = [1, 0, 0, 1, 1];
    expect(reveal(words, opacity)).toBe(true);
    for (const [i, w] of words.entries()) {
      if (opacity[i]) expect(w).toEqual(original[i]);
      for (const other of words.slice(0, i))
        expect(contact(w, w, other, other)).toBeNull();
    }
  });
  it("keeps a word hidden until it clears the next column in reading order", () => {
    const from = [word(0, 40), word(20, 0)];
    const to = [word(40, 40), word(20, 0)];
    expect(routes(from, to, [1, 1])![0]).toEqual({ enter: 0.25, leave: 0.75 });
  });
  it("leaves overlapping destinations to the native layout", () => {
    expect(routes([word(0), word(20)], [word(0), word(5)], [1, 1])).toBeNull();
  });
});

describe("Reflow motions", () => {
  const word = (x: number, y: number) => ({
    text: "Hi",
    x,
    y,
    width: 28,
    height: 15,
  });
  const from = [word(0, 0), word(140, 0), word(0, 60)];
  const to = [word(0, 0), word(0, 28), word(120, 60)];
  it.each(["arc", "cascade", "orbit"] as const)(
    "%s keeps endpoints and leaves unchanged words in place",
    (motion) => {
      const paths = flights(from, to, motion);
      expect(paths.map((p) => p[0])).toEqual(from);
      expect(paths.map((p) => p.at(-1))).toEqual(to);
      expect(paths[0]!.every((p) => p.x === 0 && p.y === 0)).toBe(true);
      for (const path of paths) {
        expect(path).toHaveLength(stops.length);
        expect(
          path.every((w) => w.width > 0 && w.height > 0 && isFinite(w.x + w.y)),
        ).toBe(true);
      }
      expect(paths[1]!.some((p) => p.width < 28 && p.y !== 0)).toBe(true);
    },
  );
  it("stages later rows behind the first in Cascade", () => {
    const p = flights(from, to, "cascade");
    const mid = stops.findIndex((t) => t >= 0.75);
    expect(1 - p[1]![mid]!.x / 140).toBeGreaterThan(p[2]![mid]!.x / 120);
  });
  it.each(["arc", "cascade", "orbit"] as const)(
    "%s keeps repeated words apart between keyframes and on reversal",
    (motion) => {
      const layout = (n: number) =>
        Array.from({ length: 10 }, (_, i) => ({
          ...word((i % n) * 32, Math.floor(i / n) * 20),
          text: "the",
        }));
      const wide = layout(5);
      const forward = flights(wide, layout(3), motion);
      const reverse = flights(
        forward.map((p) => p[14]!),
        wide,
        motion,
      );
      for (const paths of [forward, reverse]) {
        for (const [i, p] of paths.entries()) {
          for (const q of paths.slice(0, i)) {
            for (let k = 1; k < stops.length; k++) {
              const hit = contact(p[k - 1]!, p[k]!, q[k - 1]!, q[k]!);
              if (hit) throw Error("word " + i + " overlaps at segment " + k);
            }
          }
        }
      }
    },
  );
  it("keeps words legible through repeated early reversals", () => {
    let current = from;
    for (let i = 0; i < 12; i++) {
      const target = i % 2 ? from : to;
      current = flights(current, target, "orbit").map((path) => path[6]!);
      expect(Math.min(...current.map((w) => w.height))).toBeGreaterThanOrEqual(
        15 * 0.45,
      );
    }
  });
  it("lifts both rows in Arc while Orbit sweeps the rows in opposite directions", () => {
    const mid = Math.floor(stops.length / 2);
    const arc = flights(from, to, "arc");
    const orbit = flights(from, to, "orbit");
    expect(arc[1]![mid]!.y).toBeLessThan(0);
    expect(arc[2]![mid]!.y).toBeLessThan(40);
    expect(orbit[1]![mid]!.x).toBeGreaterThan(90);
    expect(orbit[2]![mid]!.x).toBeLessThan(40);
  });
  it("arrives on the first row before the bottom row departs in Cascade", () => {
    const mid = Math.floor(stops.length / 2);
    const paths = flights(from, to, "cascade");
    expect(paths[1]![mid]!.x).toBe(to[1]!.x);
    expect(paths[2]![mid]!.x).toBe(from[2]!.x);
  });
});
