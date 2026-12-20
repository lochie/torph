import { BASE_DEFAULTS } from "../../lib/utils/types";
import { parse } from "./math";
import { playback, type DerivationOptions } from "./steps";
import { trajectory } from "./motion";
export type { DerivationOptions };

const mathStyle =
  'grid-area:1/1;white-space:nowrap;font-family:var(--torph-math,"STIX Two Math","Cambria Math",math)';

function symbols(math: MathMLElement) {
  return Array.from(
    math.querySelectorAll<MathMLElement>("mi,mo,mn,mtext"),
    (el) => {
      const key = el.closest("[data-key]")?.getAttribute("data-key") ?? "";
      return {
        el,
        key: JSON.stringify([key, el.localName, el.textContent]),
        rect: el.getBoundingClientRect(),
      };
    },
  );
}

function strokes(host: HTMLElement, math: MathMLElement) {
  const lines = Array.from(math.querySelectorAll("[data-cancel]")).flatMap(
    (target) => {
      const type = target.getAttribute("data-cancel");
      return (type === "xcancel" ? [-1, 1] : [type === "bcancel" ? 1 : -1]).map(
        (direction) => {
          const line = document.createElement("span");
          line.setAttribute("aria-hidden", "true");
          line.style.cssText =
            "position:absolute;pointer-events:none;transform-origin:left center;height:var(--torph-stroke,.055em);border-radius:1em;background:var(--torph-cancel,#ff755f)";

          return { line, target, direction };
        },
      );
    },
  );
  function position() {
    const root = host.getBoundingClientRect();
    const rects = lines.map(({ target }) => target.getBoundingClientRect());
    lines.forEach(({ line, direction }, i) => {
      const r = rects[i]!;
      const w = r.width + 4,
        h = direction * r.height;
      Object.assign(line.style, {
        left: r.left - root.left - 2 + "px",
        top: (h > 0 ? r.top : r.bottom) - root.top + "px",
        width: Math.hypot(w, h) + "px",
        rotate: Math.atan2(h, w) + "rad",
      });
    });
  }
  if (lines.length) {
    position();
    host.append(...lines.map(({ line }) => line));
  }
  return { lines, position };
}

/** Walk supplied mathematical steps using the browser's MathML layout. */
export function createDerivation(options: DerivationOptions) {
  const {
    element,
    steps,
    ease = BASE_DEFAULTS.ease,
    variant = "arc",
  } = options;
  return playback(options, () => {
    let duration: number;
    const frames = steps.map(parse);
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    const host = document.createElement("span");
    host.style.cssText =
      "display:inline-grid;position:relative;place-items:center;vertical-align:middle";
    const animations = new Set<Animation>();
    let previous: MathMLElement | undefined;
    let marks: ReturnType<typeof strokes>;
    const observer =
      typeof ResizeObserver === "undefined"
        ? undefined
        : new ResizeObserver(() => marks.position());
    function finish() {
      for (const animation of animations) animation.cancel();
      animations.clear();
      previous?.remove();
      previous = undefined;
    }
    function animate(
      el: Element,
      frames: Keyframe[],
      time = duration,
      delay = 0,
    ) {
      const a = el.animate(frames, {
        duration: time,
        easing: ease,
        delay,
        fill: "backwards",
      });
      animations.add(a);
      a.onfinish = () => animations.delete(a);
      return a;
    }
    function draw(next: number, index: number | undefined, ms: number) {
      duration = ms;
      const math = frames[next]!;
      const moving =
        index !== undefined &&
        !reduce.matches &&
        duration > 0 &&
        typeof math.animate === "function";
      const old = frames[index ?? next]!;
      const before = moving ? symbols(old) : [];
      finish();
      observer?.disconnect();
      math.removeAttribute("aria-hidden");
      math.setAttribute("style", mathStyle);
      host.replaceChildren(math);
      const after = moving ? symbols(math) : [];
      marks = strokes(host, math);
      if (marks.lines.length) observer?.observe(host);
      if (!moving) return;

      const pool = new Map<string, typeof before>();
      // A surviving x should come from the uncrossed term even if a struck x appeared first.
      const removing =
        before.length > after.length &&
        !marks.lines.length &&
        !!old.querySelector("[data-cancel]");
      for (const part of before.reverse()) {
        if (removing && part.el.closest("[data-cancel]")) continue;
        const queue = pool.get(part.key);
        if (queue) queue.push(part);
        else pool.set(part.key, [part]);
      }
      const kept = new Set<MathMLElement>();
      for (const { el, key, rect } of after) {
        const prior = pool.get(key)?.pop();
        if (!prior) {
          animate(
            el,
            [
              { opacity: 0, transform: "translateY(.16em)" },
              { opacity: 1, transform: "none" },
            ],
            duration * 0.7,
            duration * 0.3,
          );
          continue;
        }
        kept.add(prior.el);
        const dx = prior.rect.left - rect.left,
          dy = prior.rect.top - rect.top;
        const scale = rect.height ? prior.rect.height / rect.height : 1;
        if (Math.abs(dx) + Math.abs(dy) < 0.2 && Math.abs(scale - 1) < 0.01)
          continue;
        el.style.transformOrigin = "0 0";
        const path = trajectory(variant, dx, dy, rect.height);
        if (scale !== 1) path[0]!.transform += " scale(" + scale + ")";
        animate(el, path);
      }
      if (kept.size < before.length) {
        previous = old;
        old.setAttribute("aria-hidden", "true");
        old.style.cssText =
          mathStyle +
          ";position:absolute;visibility:hidden;pointer-events:none";
        for (const { el } of before)
          el.style.visibility = kept.has(el) ? "inherit" : "visible";
        host.prepend(old);
        const fade = animate(
          old,
          [{ opacity: 1 }, { opacity: 0 }],
          duration * 0.38,
        );
        fade.addEventListener("finish", () => {
          if (previous === old) {
            old.remove();
            previous = undefined;
          }
        });
      }
      marks.lines.forEach(({ line }, i) => {
        animate(
          line,
          [{ scale: "0 1" }, { scale: "1 1" }],
          duration * 0.67,
          duration * (0.13 + Math.min(i, 2) * 0.1),
        );
      });
    }
    element.replaceChildren(host);
    reduce.addEventListener("change", finish);
    return {
      draw,
      destroy() {
        finish();
        observer?.disconnect();
        reduce.removeEventListener("change", finish);
        host.remove();
      },
    };
  });
}
