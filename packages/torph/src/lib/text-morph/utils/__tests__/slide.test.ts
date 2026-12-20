import { expect, it, vi } from "vitest";
import { BASE_DEFAULTS } from "../../../utils/types";
import { parseEasing, slopeAt } from "../../../utils/easing";
import { copySlide, slide, takeVelocity } from "../slide";

const { ease, duration } = BASE_DEFAULTS;
const box = () => {
  const animate = vi.fn(
    (_frames: Keyframe[], _timing: KeyframeAnimationOptions) =>
      ({ currentTime: 0, playbackRate: 1 }) as Animation,
  );
  return { element: { animate } as unknown as HTMLElement, animate };
};

it("keeps ordinary slides on the original two keyframes", () => {
  const { element, animate } = box();
  slide(element, -60, 0, duration, ease);
  expect(animate).toHaveBeenCalledExactlyOnceWith(
    [{ transform: "translate(-60px, 0px)" }, { transform: "none" }],
    { duration, easing: ease, fill: "backwards" },
  );
});

it("consumes the incoming speed before cancellation and keeps the global easing", () => {
  const { element, animate } = box();
  slide(element, -40, 0, duration, ease).currentTime = 80;
  const velocity = takeVelocity(element, duration)!;
  expect(takeVelocity(element, duration)).toBeUndefined();
  expect(velocity.x).toBeGreaterThan(0);
  slide(element, -50, 0, duration, ease, velocity);
  const [frames, options] = animate.mock.calls[1]!;
  expect(options.easing).toBe(ease);
  expect(frames).toHaveLength(2);
  const correction = parseEasing(frames[0]!.easing!)!;
  expect(correction(0)).toBe(0);
  expect(correction(1)).toBe(1);
  expect(50 * slopeAt(correction, 0)).toBeCloseTo(velocity.x, 2);
});
it("keeps a second redirect within the same frame continuous", () => {
  const { element } = box();
  slide(element, -50, 0, duration, ease, { x: 20, y: 0 });
  expect(takeVelocity(element, duration)?.x).toBeCloseTo(20);
});
it("rescales the incoming speed with playback rate and the new duration", () => {
  const { element } = box();
  const one = slide(element, 0, -80, duration, ease);
  one.currentTime = 70;
  const first = takeVelocity(element, duration)!;
  const two = slide(element, 0, -80, duration, ease);
  two.currentTime = 70;
  two.playbackRate = 1.5;
  const second = takeVelocity(element, duration * 2)!;
  expect(second.y).toBeCloseTo(first.y * 3);
});
it("rounds a turn in two dimensions and keeps its endpoint", () => {
  const { element, animate } = box();
  const motion = slide(element, 0, -50, duration, ease, { x: 15, y: 0 });
  const [frames] = animate.mock.calls[0]!;
  expect(frames[0]!.transform).toBe("translate(0px, -50px)");
  expect(frames.length).toBeGreaterThan(2);
  expect(frames.at(-1)!.transform).toBe("none");
  motion.currentTime = 5;
  expect(takeVelocity(element, duration)!.x).toBeGreaterThan(0);
});
it("limits the reverse excursion even for a very fast approach", () => {
  const { element, animate } = box();
  slide(element, 1, 0, duration, ease, { x: 500, y: 0 });
  const [frames] = animate.mock.calls[0]!;
  const curve = parseEasing(frames[0]!.easing!)!;
  const samples = Array.from({ length: 101 }, (_, i) => curve(i / 100));
  expect(Math.min(...samples)).toBeGreaterThan(-0.12);
  expect(Math.min(...samples)).toBeLessThan(0);
  expect(Math.max(...samples)).toBe(1);
});
it.each([null, 0, 400, 401])(
  "skips inactive or fresh slides at %s ms",
  (time) => {
    const { element } = box();
    slide(element, 80, 0, duration, ease).currentTime = time;
    expect(takeVelocity(element, duration)).toBeUndefined();
  },
);
it("keeps authored easing and ignores subpixel corrections", () => {
  const { element, animate } = box();
  for (const [x, curve] of [
    [55, "linear"],
    [0.2, ease],
  ] as const) {
    slide(element, x, 0, duration, curve, { x: 200, y: 40 }).currentTime = 60;
    expect(takeVelocity(element, duration)).toBeUndefined();
    const [frames, options] = animate.mock.calls.at(-1)!;
    expect(frames).toHaveLength(2);
    expect(frames[0]!.easing).toBeUndefined();
    expect(options.easing).toBe(curve);
  }
});

it("hands each split letter its own copy of the word's motion", () => {
  const word = box().element;
  const motion = slide(word, -80, 0, duration, ease);
  Object.assign(motion, {
    effect: { target: word },
    playbackRate: 1.5,
    currentTime: 80,
  });
  for (const time of [80, 120]) {
    const letter = box().element;
    const copy = { currentTime: time, playbackRate: 1 } as Animation;
    copySlide(motion, letter, copy);
    expect(copy.playbackRate).toBe(1.5);
    expect(takeVelocity(letter, duration)?.x).toBeCloseTo(
      (80 * 1.5 * slopeAt(parseEasing(ease)!, time / duration)) /
        slopeAt(parseEasing(ease)!, 0),
    );
  }
  expect(takeVelocity(word, duration)?.x).toBeGreaterThan(0);
});
