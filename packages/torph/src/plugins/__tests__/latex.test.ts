// @vitest-environment happy-dom
import { describe, it, expect, vi } from "vitest";
import { createEquation } from "../../equation";
import { parse } from "../equation/math";
import { createDerivation } from "../equation/latex";

const tex = String.raw;
describe("LaTeX steps", () => {
  it("nests fractions, indexed roots and powers in native math", () => {
    const m = parse(tex`\frac{3}{\sqrt[3]{\frac{x^2}{y_1}}}`);
    expect(m.querySelectorAll("mfrac")).toHaveLength(2);
    expect(m.querySelector("mroot mfrac msup")?.textContent).toBe("x2");
    expect(m.querySelector("msub")?.textContent).toBe("y1");
  });
  it("places limits on sums and integrals", () => {
    const m = parse(tex`\int_0^1 x\,dx+\sum^{10}_{i=1} i`);
    expect(m.querySelector("msubsup")?.textContent).toBe("∫01");
    expect(m.querySelector("munderover")?.textContent).toBe("∑i=110");
  });
  it("only stretches explicit delimiters, and preserves text spaces", () => {
    const row = parse(tex`(a)+\left[\frac{a}{b}\right]_0^1+\text{hello world}`);
    expect(row.querySelector("mo")?.getAttribute("stretchy")).toBe("false");
    expect(row.querySelector("msubsup mrow mo")?.hasAttribute("stretchy")).toBe(
      false,
    );
    expect(row.querySelector("mtext")?.textContent).toBe("hello world");
  });
  it("keeps a matrix rectangular", () => {
    const m = parse(tex`\begin{pmatrix}1&2\\3&4\end{pmatrix}`);
    expect(m.querySelectorAll("mtd")).toHaveLength(4);
    expect(() => parse(tex`\begin{bmatrix}1&2\\3\end{bmatrix}`)).toThrow();
  });
  it("renders user text literally and rejects unsupported commands", () => {
    expect(parse(tex`\text{<img>}`).querySelector("img")).toBeNull();
    for (const input of [
      "",
      tex`\frac{x}`,
      "x^^2",
      tex`\includegraphics{url}`,
      tex`\sqrt{x`,
      "{".repeat(34) + "x" + "}".repeat(34),
    ])
      expect(() => parse(input)).toThrow();
  });
  it("rejects a bad step before replacing the current equation", () => {
    const element = document.createElement("div");
    element.textContent = "previous";
    expect(() => createDerivation({ element, steps: ["x", "^"] })).toThrow();
    expect(element.textContent).toBe("previous");
  });
  it("draws explicit cancellation marks, supports jumps and cleans up", () => {
    const element = document.createElement("div");
    const d = createDerivation({
      element,
      steps: ["x", tex`\cancel{x}+\xcancel{y}`, "0"],
      duration: 0,
    });
    d.next();
    expect(element.querySelectorAll("[data-cancel]")).toHaveLength(2);
    expect(element.querySelectorAll("span[aria-hidden]")).toHaveLength(3);
    d.back();
    expect(element.textContent).toBe("x");
    d.go(2);
    expect(element.textContent).toBe("0");
    d.destroy();
    expect(element.childElementCount).toBe(0);
  });
  it("stops automatic steps when paused, manually advanced or destroyed", () => {
    vi.useFakeTimers();
    try {
      const element = document.createElement("div"),
        onStep = vi.fn();
      const d = createDerivation({
        element,
        steps: ["1", "2", "3"],
        duration: 0,
        onStep,
      });
      d.play(300);
      expect(() => d.go(4)).toThrow(RangeError);
      expect(() => d.play(-1)).toThrow(RangeError);
      expect(() => d.play(NaN)).toThrow(RangeError);
      expect(d.playing).toBe(true);
      d.pause();
      vi.advanceTimersByTime(600);
      expect(d.index).toBe(1);
      d.play(300);
      expect(d.playing).toBe(false);
      d.play(300);
      d.next();
      expect(d.playing).toBe(false);
      d.go(0);
      d.play(300);
      d.destroy();
      const calls = onStep.mock.calls.length;
      vi.runAllTimers();
      expect(onStep).toHaveBeenCalledTimes(calls);
    } finally {
      vi.useRealTimers();
    }
  });
});

describe("Equation playback", () => {
  for (const format of ["text", "latex"] as const) {
    it("steps through " + format + " equations and tears down", () => {
      const element = document.createElement("div");
      document.body.appendChild(element);
      const steps = format === "latex" ? [tex`\frac{6}{2}`, "3"] : ["6/2", "3"];
      const player = createEquation({
        element,
        format,
        steps,
        variant: "balance",
        duration: 0,
      });
      try {
        expect(
          element.querySelector(
            format === "latex" ? "math mfrac" : "[torph-kind=eq-bar]",
          ),
        ).toBeTruthy();
        expect(player.index).toBe(0);
        player.next();
        expect(player.index).toBe(1);
        player.back();
        expect(player.index).toBe(0);
        expect(() => player.go(-1)).toThrow();
        expect(() => player.go(steps.length)).toThrow();
        player.duration = 300;
        expect(player.duration).toBe(300);
      } finally {
        player.destroy();
        expect(element.childElementCount).toBe(0);
        element.remove();
      }
    });
  }
});
