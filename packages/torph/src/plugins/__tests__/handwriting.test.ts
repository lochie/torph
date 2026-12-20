// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import { TextMorph } from "../../lib/text-morph";
import { handwriting } from "../handwriting";

const strokes = {
  i: ["M9 39L6 76", "M13 21L13 22"],
  t: ["M16 16L7 76", "M1 41L30 37"],
};
let morph: TextMorph;

function mount(
  variant: "pen" | "brush" | "pencil" = "pen",
  disabled = false,
  initial = "it",
  plugin = handwriting({ variant, strokes }),
) {
  const element = document.createElement("span");
  document.body.appendChild(element);
  const animate = Element.prototype.animate;
  vi.spyOn(Element.prototype, "animate").mockImplementation(function (
    this: Element,
    frames,
    options,
  ) {
    const animation = animate.call(this, frames, options);
    animation.finished?.catch(() => {});
    return animation;
  });
  morph = new TextMorph({
    element,
    disabled,
    duration: 400,
    respectReducedMotion: false,
    plugins: [plugin],
  });
  morph.update(initial);
  return element;
}

function pauseAt(element: HTMLElement, time: number) {
  for (const path of element.querySelectorAll("path")) {
    const animation = path.getAnimations()[0]!;
    animation.pause();
    animation.currentTime = time;
  }
}

afterEach(() => {
  morph?.destroy();
  document.body.replaceChildren();
  vi.restoreAllMocks();
});

describe("handwriting", () => {
  it("writes the first visible value after an empty initial render", () => {
    const el = mount("pen", false, "");
    morph.update("it");
    expect(el.querySelectorAll("svg")).toHaveLength(2);
  });
  it.each([
    ["", "it "],
    [" it", ""],
  ])(
    "resumes a reversal from %j to %j with a space at the edge",
    (from, to) => {
      const el = mount("pen", false, from);
      morph.update(to);
      pauseAt(el, 125);
      morph.update(from);
      const delays = Array.from(
        el.querySelectorAll("path"),
        (p) => p.getAnimations()[0]!.effect!.getTiming().delay!,
      );
      expect(Math.min(...delays)).toBeCloseTo(400 / 3 - 275);
    },
  );
  it("forgets an interrupted stroke when reusing the root after destroy", () => {
    const plugin = handwriting({ strokes });
    const element = mount("pen", false, "it", plugin);
    morph.update("");
    pauseAt(element, 125);
    morph.destroy();
    element.replaceChildren();
    morph = new TextMorph({ element, duration: 400, plugins: [plugin] });
    morph.update("");
    morph.update("it");
    expect(
      element.querySelector("path")!.getAnimations()[0]!.effect!.getTiming()
        .delay,
    ).toBe(0);
  });
  it("only writes appended letters and hides the pen layer from assistive technology", () => {
    const el = mount();
    morph.update("itt");
    expect(el.querySelectorAll("svg")).toHaveLength(1);
    expect(el.querySelectorAll('[aria-hidden="true"] svg path')).toHaveLength(
      2,
    );
    expect(el.querySelector("path")?.getAttribute("d")).toBe(strokes.t[0]);
  });
  it("erases the crossbar before the downstroke", () => {
    const el = mount("brush");
    morph.update("i");
    const paths = el.querySelectorAll("path");
    expect(paths).toHaveLength(2);
    const delays = Array.from(
      paths,
      (p) => p.getAnimations()[0]!.effect!.getTiming().delay,
    );
    expect(delays).toEqual([200, 0]);
  });
  it("retraces each stroke in reverse time when clearing a word", () => {
    const el = mount();
    morph.update("");
    const timings = Array.from(el.querySelectorAll("path"), (path) =>
      path.getAnimations()[0]!.effect!.getTiming(),
    );
    expect(timings.map((t) => t.direction)).toEqual(Array(4).fill("reverse"));
    for (const [i, t] of timings.entries()) {
      expect(t.delay).toBe((3 - i) * 100);
      expect(t.duration).toBe(100);
    }
  });
  it("removes the pencil layer on interruption", () => {
    const el = mount("pencil");
    morph.update("itt");
    const paths = el.querySelectorAll("path");
    expect(paths).toHaveLength(4);
    morph.update("it!");
    for (const p of paths) expect(p.isConnected).toBe(false);
  });
  it("uses the original glyph if a stroke is missing", () => {
    const el = mount();
    morph.update("it!");
    expect(el.querySelector("svg")).toBeNull();
    expect(el.textContent).toContain("!");
  });
  it("does not create drawings when motion is disabled", () => {
    const el = mount("pen", true);
    morph.update("itt");
    expect(el.textContent).toBe("itt");
    expect(el.querySelector("svg")).toBeNull();
  });
  it("keeps the plugin key stable for a reused stroke set", () => {
    const a = handwriting({ strokes });
    expect(a.key).toBe(handwriting({ strokes }).key);
    expect(a.key).not.toBe(handwriting({ strokes: { ...strokes } }).key);
    expect(a.key).not.toBe(handwriting({ strokes, variant: "brush" }).key);
  });
});
