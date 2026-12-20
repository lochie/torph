// @vitest-environment happy-dom
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { MorphController, TextMorph } from "../index";
import type { TextMorphOptions } from "../types";
import { stamp } from "../../../plugins/stamp";
import { ATTR_ROOT, ATTR_SR, ATTR_TEXT } from "../../utils/constants";

const observe = vi.fn();
const unobserve = vi.fn();
let report: (entries: { target: Element; isIntersecting: boolean }[]) => void;
class Observer {
  observe = observe;
  unobserve = unobserve;
  constructor(callback: typeof report) {
    report = callback;
  }
}
const mounted = new Set<TextMorph>();
function mount(options: Partial<TextMorphOptions> = {}) {
  const element = document.createElement("span");
  document.body.append(element);
  const start = vi.fn(),
    cancel = vi.fn(),
    complete = vi.fn();
  const morph = new TextMorph({
    element,
    respectReducedMotion: false,
    suspendOffscreen: true,
    onAnimationStart: start,
    onAnimationCancel: cancel,
    onAnimationComplete: complete,
    ...options,
  });
  mounted.add(morph);
  const visible = (isIntersecting: boolean) =>
    report([{ target: element, isIntersecting }]);
  const label = () => element.querySelector(`[${ATTR_SR}]`)?.textContent;
  morph.update("ONE");
  return { element, morph, start, cancel, complete, visible, label };
}
beforeEach(() => {
  vi.stubGlobal("IntersectionObserver", Observer);
});
afterEach(() => {
  for (const morph of mounted) morph.destroy();
  mounted.clear();
  document.body.replaceChildren();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.clearAllMocks();
});

it("leaves observation off by default and captures option changes in wrapper keys", () => {
  const { morph, element } = mount({ suspendOffscreen: undefined });
  expect(observe).not.toHaveBeenCalled();
  expect(MorphController.serializeConfig({})).not.toBe(
    MorphController.serializeConfig({ suspendOffscreen: true }),
  );
  morph.configure({ suspendOffscreen: true });
  morph.configure({ duration: 350 });
  expect(observe).toHaveBeenCalledExactlyOnceWith(element);
});

it("keeps labels and formatted text current without measuring or animating", () => {
  const { morph, element, visible, label, start } = mount({
    locale: "en-US",
    decimals: 2,
  });
  visible(false);
  const animate = vi.spyOn(Element.prototype, "animate");
  const rect = vi.spyOn(Element.prototype, "getBoundingClientRect");
  const style = vi.spyOn(globalThis, "getComputedStyle");
  morph.update("TWO");
  morph.update(1234.5);
  expect(label()).toBe("1,234.50");
  expect(element.querySelector(`[${ATTR_TEXT}]`)?.textContent).toBe(label());
  expect(start).not.toHaveBeenCalled();
  expect(animate).not.toHaveBeenCalled();
  expect(rect).not.toHaveBeenCalled();
  expect(style).not.toHaveBeenCalled();
});

it("animates the first new value after returning without replaying skipped values", () => {
  const { morph, visible, start, cancel } = mount();
  visible(false);
  morph.update("TWO");
  visible(true);
  morph.update("TWO");
  expect(start).not.toHaveBeenCalled();
  morph.update("THREE");
  expect(start).toHaveBeenCalledTimes(1);
  expect(cancel).not.toHaveBeenCalled();
});

it("settles an interrupted tween once and drops its timers", async () => {
  vi.useFakeTimers();
  const tween = vi.fn(() => [{ at: 500, value: "OLD" }]);
  const { morph, start, cancel, complete, visible, label, element } = mount({
    plugins: [{ name: "test", tween }],
  });
  morph.update("TWO");
  visible(false);
  await Promise.resolve();
  expect(start).toHaveBeenCalledTimes(1);
  expect(cancel).toHaveBeenCalledTimes(1);
  expect(complete).not.toHaveBeenCalled();
  expect(element.querySelector(`[${ATTR_TEXT}]`)?.textContent).toBe("TWO");
  morph.update("THREE");
  await vi.advanceTimersByTimeAsync(600);
  expect(element.querySelector(`[${ATTR_TEXT}]`)?.textContent).toBe("THREE");
  expect(tween).toHaveBeenCalledTimes(1);
  expect(label()).toBe("THREE");
});

it("keeps a queued update when the running animation leaves the viewport", async () => {
  const { morph, visible, start, cancel, label } = mount();
  morph.update("TWO");
  morph.queue("LATEST");
  visible(false);
  await Promise.resolve();
  expect(label()).toBe("LATEST");
  expect(start).toHaveBeenCalledTimes(1);
  expect(cancel).toHaveBeenCalledTimes(1);
});

it("tracks multiple elements independently and resumes when disabled at runtime", () => {
  const a = mount(),
    b = mount();
  report([
    { target: a.element, isIntersecting: false },
    { target: b.element, isIntersecting: true },
  ]);
  a.morph.update("TWO");
  b.morph.update("TWO");
  expect(a.start).not.toHaveBeenCalled();
  expect(b.start).toHaveBeenCalledTimes(1);
  a.morph.configure({ suspendOffscreen: undefined });
  expect(unobserve).toHaveBeenCalledWith(a.element);
  a.visible(false);
  a.morph.update("THREE");
  expect(a.start).toHaveBeenCalledTimes(1);
});

it("ignores notifications and a queued suspension after destroy", async () => {
  const { morph, element, visible, cancel } = mount();
  morph.update("TWO");
  visible(false);
  morph.destroy();
  mounted.delete(morph);
  visible(false);
  await Promise.resolve();
  expect(unobserve).toHaveBeenCalledExactlyOnceWith(element);
  expect(cancel).not.toHaveBeenCalled();
});

it("falls back to normal animation when the browser lacks IntersectionObserver", () => {
  vi.stubGlobal("IntersectionObserver", undefined);
  const { morph, start } = mount();
  morph.update("TWO");
  expect(start).toHaveBeenCalledTimes(1);
});

it("respects disabled mode for both visibility states", () => {
  const { element, morph, start, visible } = mount({ disabled: true });
  visible(false);
  morph.update("TWO");
  visible(true);
  morph.update("THREE");
  expect(element.textContent).toBe("THREE");
  expect(start).not.toHaveBeenCalled();
});

it("reuses the line and its measurement points across offscreen changes", () => {
  const { element, morph, visible, label } = mount();
  visible(false);
  const line = element.querySelector(`[${ATTR_TEXT}]`)!;
  const text = line.lastChild;
  const create = vi.spyOn(document, "createElement");
  for (const value of ["A B", "", "1,234.50", "🌍", "مرحبا"]) {
    morph.update(value);
    expect(label()).toBe(value);
    expect(line.lastChild).toBe(text);
    expect(line.textContent).toBe(value || "\u200B");
  }
  expect(create).not.toHaveBeenCalled();
  expect(line.isConnected).toBe(true);
});

it("restores line breaks, then animates from the latest multiline value", () => {
  const { element, morph, visible, label, start } = mount();
  visible(false);
  morph.update("ONE\nTWO");
  expect(element.querySelectorAll("br")).toHaveLength(1);
  morph.update("THREE");
  expect(element.querySelectorAll("br")).toHaveLength(0);
  morph.update("FOUR\nFIVE");
  visible(true);
  morph.update("FIVE\nFOUR");
  expect(start).toHaveBeenCalledTimes(1);
  expect(label()).toBe("FIVE\nFOUR");
});

it("keeps a plugin's segment history even while outside the viewport", () => {
  const seen: string[] = [];
  const { element, morph, visible, label } = mount({
    plugins: [
      {
        name: "history",
        whole(value, { previous, id }) {
          seen.push(previous.map((s) => s.string).join(""));
          return [{ id: previous[0]?.id ?? id(), string: value.toLowerCase() }];
        },
      },
    ],
  });
  visible(false);
  morph.update("TWO");
  morph.update("THREE");
  expect(element.querySelector(`[${ATTR_TEXT}]`)?.textContent).toBe("three");
  expect(label()).toBe("THREE");
  visible(true);
  morph.update("FOUR");
  expect(seen).toEqual(["", "one", "two", "three"]);
});

it("cancels the Stamp shake without cancelling the app's root animation", async () => {
  const { element, morph, visible } = mount({ plugins: [stamp()] });
  const external = element.animate([{ opacity: 1 }, { opacity: 0.99 }], {
    duration: 9000,
  });
  external.finished.catch(() => {});
  const cancel = vi.spyOn(external, "cancel");
  const animate = vi.spyOn(element, "animate");
  morph.update("TWO");
  const shake = animate.mock.results
    .map((r) => r.value as Animation)
    .find((a) => a.effect?.getTiming().delay === 180);
  expect(shake).toBeDefined();
  const stop = vi.spyOn(shake!, "cancel");
  visible(false);
  await Promise.resolve();
  expect(stop).toHaveBeenCalledTimes(1);
  expect(cancel).not.toHaveBeenCalled();
});

it("does not retain an exit that resolves after the label has settled offscreen", async () => {
  let finish!: () => void;
  const pending = new Promise<void>((resolve) => {
    finish = resolve;
  });
  const { morph, visible, element } = mount({
    plugins: [
      {
        name: "delayed",
        linger: 1,
        animate: { text: { exit: () => pending } },
      },
    ],
  });
  morph.update("TWO");
  const box = element.querySelector("[torph-lingering]");
  expect(box).toBeTruthy();
  visible(false);
  await Promise.resolve();
  expect(box?.isConnected).toBe(false);
  finish();
  await new Promise((resolve) => setTimeout(resolve, 0));
  expect(morph["spent"].size).toBe(0);
});

it("stays destroyed when a cancellation callback tears down the morph", async () => {
  const { morph, element, visible } = mount();
  morph.configure({ onAnimationCancel: () => morph.destroy() });
  morph.update("TWO");
  visible(false);
  await Promise.resolve();
  mounted.delete(morph);
  expect(element.hasAttribute(ATTR_ROOT)).toBe(false);
  expect(unobserve).toHaveBeenCalledExactlyOnceWith(element);
});

it("rebuilds the line if its text node was replaced", () => {
  const { element, morph, visible } = mount();
  visible(false);
  const line = element.querySelector(`[${ATTR_TEXT}]`)!;
  line.lastChild!.replaceWith(document.createElement("i"));
  morph.update("TWO");
  expect(element.querySelector(`[${ATTR_TEXT}]`)?.textContent).toBe("TWO");
});
