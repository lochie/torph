import { expect, it, vi } from "vitest";
import { trace } from "../glyph-morph/font";
import { glyphMorph } from "../glyph-morph";
import {
  pair,
  interpolate,
  transition,
  pathData,
  type Outline,
} from "../glyph-morph/outline";
import type { Segment } from "../../lib/utils/types";

const glyphs = Object.fromEntries(
  Array.from("COLDGW08", (c) => [c, ["M0 0L10 0L10 10Z"]]),
);
const plugin = glyphMorph({ glyphs });
let counter = 0;
function cut(value: string, previous: Segment[] = []) {
  return plugin.whole!(value, {
    previous,
    locale: "en",
    id: () => String(counter++),
  })!;
}
it("keeps unchanged letters before assigning outlines to substitutions", () => {
  const old = cut("COLD");
  expect(cut("GLOW", old).map((p) => p.id)).toEqual([
    old[0]!.id,
    old[2]!.id,
    old[1]!.id,
    old[3]!.id,
  ]);
});
it("matches repeats once and leaves unknown graphemes whole", () => {
  const old = cut("GOOD");
  const next = cut("OO👩‍🎤GOLD", old);
  expect(next[2]!.string).toBe("👩‍🎤");
  expect(next.slice(0, 2).map((p) => p.id)).toEqual([old[2]!.id, old[1]!.id]);
  expect(new Set(next.map((p) => p.id)).size).toBe(next.length);
});
it("keeps the unchanged repeated digit and whitespace in place", () => {
  const old = cut("8 8");
  const next = cut("0 8", old);
  expect(next.map((p) => p.string).join("")).toBe("0 8");
  expect(next.map((p) => p.id)).toEqual(old.map((p) => p.id));
});
it("uses the active font for punctuation and keeps whitespace separate", () => {
  const first = cut("C");
  expect(cut("?", first)[0]!.id).toBe(first[0]!.id);
  expect(cut(" ", first)[0]!.id).not.toBe(first[0]!.id);
});
const square: Outline = [
  [
    [0, 0],
    [10, 0],
    [10, 10],
    [0, 10],
  ],
];
it("aligns reversed and rotated paths before drawing", () => {
  const rings = pair(square, [
    [
      [10, 10],
      [10, 0],
      [0, 0],
      [0, 10],
    ],
  ]);
  expect(interpolate(rings, 0.5)).toEqual(square);
});
it("shrinks a disappearing hole and restores it in reverse", () => {
  const hole: Outline = [
    ...square,
    [
      [2, 2],
      [8, 2],
      [8, 8],
      [2, 8],
    ],
  ];
  const closed = interpolate(pair(hole, square), 0.5);
  expect(closed[1]).toEqual(Array(4).fill([5, 5]));
  expect(interpolate(pair(square, hole), 0.5)).toEqual(closed);
  expect(interpolate(pair(square, hole), 1)).toEqual(hole);
});
it("draws intermediate geometry", () => {
  const line = interpolate(
    pair(square, [
      [
        [2, 0],
        [12, 0],
        [12, 10],
        [2, 10],
      ],
    ]),
    0.5,
  );
  expect(pathData(line)).toBe("M1 0L11 0L11 10L1 10Z");
});
it("rejects a zero-sized viewBox", () => {
  expect(() => glyphMorph({ glyphs, unitsPerEm: 0 })).toThrow(RangeError);
});

it.each(["morph", "liquid", "ink"] as const)(
  "keeps common edges pinned in %s",
  (variant) => {
    const initial: Outline = [
      [
        [0, 0],
        [100, 0],
        [200, 0],
        [300, 0],
        [300, 300],
        [200, 300],
        [100, 300],
        [0, 300],
      ],
    ];
    const final: Outline = [
      [
        [0, 0],
        [300, 0],
        [300, 300],
        [200, 300],
        [200, 180],
        [100, 180],
        [100, 300],
        [0, 300],
      ],
    ];
    for (const [a, b] of [
      [initial, final],
      [final, initial],
    ] as const) {
      const draw = transition(a, b, variant, 1000);
      for (const t of [0.1, 0.3, 0.5, 0.7, 0.9]) {
        const [points] = draw(t);
        expect(
          points!.filter(([, y]) => y < 100).every(([, y]) => y === 0),
        ).toBe(true);
        expect(points).toContainEqual([300, 0]);
        expect(points).toContainEqual([0, 0]);
        expect(points!.some(([, y]) => y > 100 && y < 300)).toBe(true);
      }
    }
  },
);

it("finds separate contours for a counter and a detached accent", () => {
  const rows = ["01110", "00000", "11111", "10001", "10001", "11111"];
  const pixels = Uint8ClampedArray.from(
    [...rows.join("")].flatMap((c) => [0, 0, 0, Number(c) * 255]),
  );
  expect(
    trace(pixels, 5)
      .map((r) => r.length)
      .sort((a, b) => a - b),
  ).toEqual([8, 10, 18]);
});
it("works without an outline map", () => {
  const font = glyphMorph();
  const id = () => "new";
  const old = [{ string: "é", id: "accent" }];
  expect(font.whole!("ñ", { previous: old, id, locale: "es" })).toEqual([
    { string: "ñ", id: "accent" },
  ]);
});

it("falls back to the engine when grapheme segmentation is unavailable", () => {
  vi.stubGlobal("Intl", { ...Intl, Segmenter: undefined });
  try {
    expect(cut("COLD")).toBeNull();
  } finally {
    vi.unstubAllGlobals();
  }
});
it("reserves stable positions before assigning a moved repeat", () => {
  const old = cut("LEVEL");
  const next = cut("LEVER", old);
  expect(next.map((p) => p.id)).toEqual(old.map((p) => p.id));
});
