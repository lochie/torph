// @vitest-environment happy-dom
import { expect, it, vi } from "vitest";
import type { MotionContext } from "../../lib/text-morph/plugin";
import { BASE_DEFAULTS } from "../../lib/utils/types";
import { variableFont, type VariableFontOptions } from "../variable-font";

function run(
  options: VariableFontOptions,
  x = 60,
  text = "A",
  ease: string = BASE_DEFAULTS.ease,
  index = 0,
  labels = ["A", "B"],
) {
  const plugin = variableFont(options);
  const el = document.createElement("span");
  el.style.fontWeight = "450";
  el.style.fontVariationSettings = '"GRAD" 30, "wdth" 80';
  el.textContent = text;
  const root = document.createElement("span");
  el.setAttribute("torph-item", "");
  root.append(el);
  for (const label of labels.slice(1)) {
    const box = el.cloneNode() as HTMLElement;
    box.textContent = label;
    root.append(box);
  }
  document.body.append(root);
  const state = plugin.read!(root, getComputedStyle(el), {
    from: labels.join(""),
    to: [...labels].reverse().join(""),
  });
  root.remove();
  const animate = vi.fn<MotionContext<unknown>["animate"]>();
  plugin.decorate!.text!.persist!(el, {
    state,
    kind: "text",
    mover: el,
    signal: new AbortController().signal,
    index,
    arriving: 0,
    leaving: 0,
    animate,
    delta: { x, y: 0 },
    duration: 400,
    ease,
    line: { height: 40, clear: 40 },
  });
  const call = animate.mock.calls[0];
  return { frames: call?.[1] as Keyframe[] | undefined, timing: call?.[2] };
}
it("pulses the weight, keeps other axes and uses the caller's timing", () => {
  const { frames, timing } = run({});
  expect(frames![2]!.fontVariationSettings).toBe(
    '"wght" 950, "wdth" 80, "slnt" 0, "GRAD" 30',
  );
  expect(frames![0]!.fontVariationSettings).toEqual(
    frames!.at(-1)!.fontVariationSettings,
  );
  expect(timing).toMatchObject({ duration: 400, easing: BASE_DEFAULTS.ease });
  expect(frames!.every((frame) => !("transform" in frame))).toBe(true);
});
it("compresses and expands only the width", () => {
  const { frames } = run({ variant: "stretch", width: 120 });
  expect(frames![1]!.fontVariationSettings).toContain('"wght" 450, "wdth" 25');
  expect(frames![2]!.fontVariationSettings).toContain('"wght" 450, "wdth" 120');
});
it("gives a faster letter more momentum", () => {
  expect(
    run({ variant: "momentum" }, 10).frames![1]!.fontVariationSettings,
  ).toContain('"slnt" -5');
  expect(
    run({ variant: "momentum" }, -60).frames![1]!.fontVariationSettings,
  ).toContain('"slnt" -10');
});
it("skips whitespace and sanitizes nonfinite peaks", () => {
  expect(run({}, 60, " ").frames).toBeUndefined();
  expect(run({ weight: NaN }).frames![2]!.fontVariationSettings).toContain(
    '"wght" 950',
  );
});
it("keeps keyframe offsets in order for overshooting timing functions", () => {
  const { frames } = run({}, 60, "A", "cubic-bezier(0.1, 1.8, 0.3, 1)");
  expect(frames!.map((frame) => frame.offset)).toEqual([
    0, 0.14, 0.32, 0.52, 0.74, 1,
  ]);
});

it("staggers the crest while keeping a shared start and landing", () => {
  const first = run({}).frames!;
  const last = run({}, 60, "A", BASE_DEFAULTS.ease, 1).frames!;
  expect(last[2]!.offset).toBeGreaterThan(first[2]!.offset as number);
  expect(last[0]!.offset).toBe(0);
  expect(last.at(-1)!.offset).toBe(1);
});
it("reduces both extremes without changing resting axes", () => {
  const frames = run({ strength: 0.5 }).frames!;
  expect(frames[1]!.fontVariationSettings).toContain('"wght" 275');
  expect(frames[2]!.fontVariationSettings).toContain('"wght" 700');
  expect(frames[5]!.fontVariationSettings).toBe(
    frames[0]!.fontVariationSettings,
  );
  expect(run({ strength: 0 }).frames).toBeUndefined();
});
it("takes the same slant from a fine italic stroke to heavy ink", () => {
  const frames = run({ variant: "italic", slant: -15 }).frames!;
  expect(frames[1]!.fontVariationSettings).toContain(
    '"wght" 250, "wdth" 75, "slnt" -15',
  );
  expect(frames[3]!.fontVariationSettings).toContain(
    '"wght" 950, "wdth" 151, "slnt" -15',
  );
  expect(frames[5]!.fontVariationSettings).toBe(
    frames[0]!.fontVariationSettings,
  );
});
it("sweeps through a custom axis only if its resting value is known", () => {
  const frames = run({
    variant: "wave",
    axes: { GRAD: 90, CASL: 1 },
    strength: 0.5,
  }).frames!;
  expect(frames[2]!.fontVariationSettings).toContain('"GRAD" 60');
  expect(frames[2]!.fontVariationSettings).not.toContain("CASL");
  expect(frames[5]!.fontVariationSettings).toContain('"GRAD" 30');
});

it("starts retained text at the source axes and lands on the destination style", () => {
  const frames = run({
    from: { wght: 300, slnt: -8, wdth: NaN, GRAD: -20, MONO: 1 },
  }).frames!;
  expect(frames[0]!.fontVariationSettings).toBe(
    '"wght" 300, "wdth" 80, "slnt" -8, "GRAD" -20',
  );
  expect(frames.at(-1)!.fontVariationSettings).toBe(
    '"wght" 450, "wdth" 80, "slnt" 0, "GRAD" 30',
  );
});

it("spreads a wave by moving boxes even for words and emoji", () => {
  const peak = (index: number, labels: string[]) =>
    run({ variant: "wave" }, 60, labels[0], BASE_DEFAULTS.ease, index, labels)
      .frames![2]!.offset;
  expect(peak(2, ["less", "is", "more"])).toBe(peak(1, ["A", "👩‍🎤"]));
  expect(peak(1, ["less", "is", "more"])).toBeLessThan(
    peak(2, ["less", "is", "more"])!,
  );
});
