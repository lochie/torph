import type { MotionContext, TorphPlugin } from "../../lib/text-morph/plugin";
import { segmentText } from "../../lib/text-morph/utils/segment";

export type HingeOptions = {
  /** Smooth uses Torph's easing across the turn. Mechanical adds a seam and a springy landing. */
  variant?: "smooth" | "mechanical";
  /** Turns per changed position, including the final turn (1–6). */
  flips?: number;
  /** Pool for random intermediate faces. */
  glyphs?: string;
  /** Delay per changed cell as a fraction of duration, capped at half the morph. */
  stagger?: number;
  /** Strength of the landing rebound (0–1). */
  bounce?: number;
  lighting?: boolean;
  /** One tick per completed turn. The host can play a short sound here. */
  onClick?: () => void;
};

const css = `
[data-hinge="airport"] { --torph-hinge-bg:#292b2e; --torph-hinge-ink:#ffce55 }
[data-hinge="clock"] { --torph-hinge-bg:#421d18; --torph-hinge-ink:#ffeacc }
[data-hinge] [torph-item]:not(br) {
  color:var(--torph-hinge-ink, inherit); background:var(--torph-hinge-bg, Canvas);
  border-radius:.065em;
}
[data-torph-turn] {
  position:absolute; inset:0; pointer-events:none; user-select:none;
  visibility:hidden; overflow:hidden; border-radius:inherit;
}
[data-torph-half] {
  position:absolute; left:0; width:100%; height:50%; overflow:hidden;
  background:var(--torph-hinge-bg, Canvas); backface-visibility:hidden;
  transform-origin:50% 100%; top:0;
}
[data-torph-half]::before {
  content:attr(data-glyph); position:absolute; left:0; top:0;
  white-space:pre; height:200%; width:100%;
}
[data-torph-half="lower"], [data-torph-half="lower"]::before {
  top:auto; bottom:0; transform-origin:50% 0;
}
[data-torph-half] > span {
  position:absolute; inset:0; background:linear-gradient(#0005,#000b);
}
[data-torph-half="lower"] > span { background:linear-gradient(#fff6,#fff1) }
[data-hinge][data-hinge-seam] [torph-item]::after, [data-torph-turn="mechanical"]::after {
  content:""; position:absolute; inset:0; pointer-events:none; border-radius:inherit;
  background:linear-gradient(#ffffff08,transparent 48%,#0001 51%,transparent),
    linear-gradient(#080808dc,#080808dc) center/100% max(1px,.022em) no-repeat;
  box-shadow:inset .019em 0 #0009,inset -.019em 0 #0009;
}`;

type State = {
  rank: number;
  shared: boolean;
  paper: string;
  widths: Map<Element, number>;
  rtl: boolean;
};

const callbacks = new WeakMap<() => void, number>();
let nextCallback = 0;

// Wrappers compare serialized plugin keys when deciding to replace a callback.
function callbackKey(fn: HingeOptions["onClick"]) {
  if (!fn) return 0;
  let key = callbacks.get(fn);
  if (key === undefined) callbacks.set(fn, (key = ++nextCallback));
  return key;
}

const letters = [{ name: "cells", letters: true }];
const limit = (n: number, max: number) =>
  Number.isFinite(n) ? Math.min(max, Math.max(0, n)) : 0;

function glyphsOf(value: string, locale: Intl.LocalesArgument) {
  if (typeof Intl.Segmenter !== "function")
    return Array.from(value, (g) => (g === " " ? "\u00a0" : g));
  return segmentText(value, locale, letters).map((s) => s.string);
}

function drum(start: string, end: string, count: number, pool: string[]) {
  const faces = [start];
  while (faces.length < count) {
    const choices = pool.filter((g) => g !== faces.at(-1) && g !== end);
    if (!choices.length) break;
    faces.push(choices[Math.floor(Math.random() * choices.length)]!);
  }
  faces.push(end);
  return faces;
}

function part(parent: HTMLElement, name: string, value = "") {
  const el = parent.ownerDocument.createElement("span");
  el.setAttribute(name, value);
  parent.append(el);
  return el;
}

function half(parent: HTMLElement, glyph: string, side: "upper" | "lower") {
  const el = part(parent, "data-torph-half", side);
  el.dataset.glyph = glyph;
  return el;
}

// Keep the wider outgoing face aligned with its neighbours without another layout read.
function fitOutgoing(
  box: HTMLElement,
  group: HTMLElement,
  top: HTMLElement,
  base: HTMLElement,
  { state, duration, ease }: MotionContext<State>,
  animations: Animation[],
) {
  const oldWidth = state.widths.get(box) ?? 0;
  const width = parseFloat(box.style.width);
  if (!(width > 0 && oldWidth > width + 0.1)) return;
  group.style.overflow = "visible";
  for (const panel of [top, base]) {
    panel.style.width = oldWidth + "px";
    panel.style.transformOrigin = (state.rtl ? "right" : "left") + " bottom";
    if (state.rtl) panel.style.left = width - oldWidth + "px";
    animations.push(
      panel.animate([{ scale: "1 1" }, { scale: width / oldWidth + " 1" }], {
        duration,
        easing: ease,
        fill: "both",
      }),
    );
  }
}

/** Each place owns a hinge. The incoming face takes over exactly at edge-on. */
export function hinge({
  variant = "smooth",
  flips = 1,
  glyphs = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789",
  stagger = variant === "mechanical" ? 0.045 : 0,
  bounce = variant === "mechanical" ? 0.6 : 0,
  lighting = variant === "mechanical",
  onClick,
}: HingeOptions = {}): TorphPlugin<State> {
  const smooth = variant === "smooth";
  const count = Math.max(1, Math.floor(limit(flips, 6)));
  const pool =
    count > 1 ? glyphsOf(glyphs, "en").filter((g) => g !== "\n") : [];
  const kick = limit(bounce, 1) * 10;
  const spacing = limit(stagger, 0.5);
  const rotate = (degrees: number, offset: number, easing = "linear") => ({
    transform: `perspective(5em) rotateX(${degrees}deg)`,
    offset,
    easing: smooth ? "linear" : easing,
  });
  const land = kick ? 0.84 : 1;
  const rising = [rotate(0, 0, "ease-in"), rotate(-90, 0.5), rotate(-90, 1)];
  const falling = [
    rotate(90, 0),
    rotate(90, 0.5),
    rotate(0, land, "ease-out"),
    ...(kick ? [rotate(kick, 0.92, "ease-in"), rotate(0, 1)] : []),
  ];
  const reflection = [
    { opacity: 1, offset: 0 },
    { opacity: 1, offset: 0.5 },
    { opacity: 0, offset: land },
    { opacity: 0, offset: 1 },
  ];
  const interrupted = new WeakMap<HTMLElement, string>();
  const slides = new WeakSet<Animation>();

  function turn(
    box: HTMLElement,
    ctx: MotionContext<State>,
    start: string,
    end: string,
  ) {
    const { mover, duration, signal, state } = ctx;
    const from = interrupted.get(box) ?? start;
    interrupted.delete(box);
    if (
      from === end ||
      (!from.trim() && !end.trim()) ||
      !duration ||
      signal.aborted
    )
      return [];
    const faces = drum(from, end, count, pool);
    const delay = duration * Math.min(0.5, state.rank++ * spacing);
    const each = (duration - delay) / (faces.length - 1);
    const animations: Animation[] = [];
    const turns: HTMLElement[] = [];
    const hinges: Animation[] = [];
    const ink = mover.firstElementChild as HTMLElement | null;
    const host = ink ?? mover;
    // Keep the text measurable for a shared transition interrupted during a turn.
    if (!ink && state.shared && mover.firstChild) {
      const label = part(mover, "data-torph-label");
      label.append(mover.firstChild!);
    }
    for (let i = 0; i < faces.length - 1; i++) {
      const group = host.ownerDocument.createElement("span");
      group.dataset.torphTurn = variant;
      group.setAttribute("aria-hidden", "true");
      turns.push(group);
      const before = faces[i]!,
        after = faces[i + 1]!;
      half(group, after, "upper");
      const base = half(group, before, "lower");
      const top = half(group, before, "upper");
      const bottom = half(group, after, "lower");
      if (i === 0 && start === from)
        fitOutgoing(box, group, top, base, ctx, animations);
      const timing = {
        duration: each,
        delay: delay + i * each,
        fill: "both" as const,
        easing: smooth ? ctx.ease : "linear",
      };
      const visible = group.animate(
        { visibility: ["visible", "visible"] },
        { ...timing, fill: i === 0 ? "backwards" : "none" },
      );
      animations.push(visible);
      if (onClick)
        void visible.finished.then(
          () => {
            if (!signal.aborted) onClick();
          },
          () => {},
        );
      const upper = top.animate(rising, timing);
      hinges.push(upper);
      animations.push(upper, bottom.animate(falling, timing));
      if (lighting)
        animations.push(
          part(top, "data-torph-shade").animate({ opacity: [0, 1, 1] }, timing),
          part(bottom, "data-torph-shade").animate(reflection, timing),
        );
    }
    host.append(...turns);
    function clear() {
      signal.removeEventListener("abort", stop);
      for (const group of turns) group.remove();
    }
    function stop() {
      // Eased progress crosses the hinge long before half the elapsed time.
      let at = 0;
      for (const hinge of hinges) {
        if ((hinge.effect?.getComputedTiming().progress ?? 0) < 0.5) break;
        at++;
      }
      interrupted.set(box, faces[at]!);
      queueMicrotask(() => interrupted.delete(box));
      clear();
      for (const a of animations) a.cancel();
    }
    signal.addEventListener("abort", stop, { once: true });
    // Every panel in the final turn settles on the same frame.
    void hinges.at(-1)!.finished.then(clear, clear);
    return animations;
  }
  return {
    name: "hinge",
    key: JSON.stringify([
      variant,
      count,
      glyphs,
      stagger,
      kick,
      lighting,
      callbackKey(onClick),
    ]),
    css,
    letters: true,
    boxes: () => true,
    runs: { claim: () => true },
    whole(value, { previous, locale, id }) {
      return glyphsOf(value, locale).map((string, i) => {
        const old = previous[i];
        // An empty value has a reserved placeholder. A line break has no hinge.
        const reuse =
          old?.kind === "text" && (old.string === "\n") === (string === "\n");
        return { id: reuse ? old.id : id(), string, kind: "text" };
      });
    },
    read(root, style) {
      const shared = root.hasAttribute("torph-shared");
      const widths = new Map<Element, number>();
      if (!shared) {
        for (const box of root.querySelectorAll<HTMLElement>(
          ":scope > [torph-item]:not([torph-exiting])",
        ))
          widths.set(box, parseFloat(box.style.width));
      }
      return {
        rank: 0,
        shared,
        widths,
        rtl: style.direction === "rtl",
        paper: shared ? style.getPropertyValue("--torph-hinge-bg") : "",
      };
    },
    prepare(root, { shared, paper }) {
      if (shared && paper) root.style.setProperty("--torph-hinge-bg", paper);
    },
    teardown(root) {
      for (const animation of root.getAnimations({ subtree: true })) {
        if (slides.has(animation)) animation.cancel();
      }
    },
    animate: {
      text: {
        persist(box, ctx) {
          const { delta, from, animate, duration, ease, mover, was } = ctx;
          const x = delta.x + (from?.tx ?? 0),
            y = delta.y + (from?.ty ?? 0);
          const motion = turn(box, ctx, was ?? "", mover.textContent ?? "");
          if (!x && !y) return motion;
          // The engine snapshots the slide after aborting the local hinges.
          const slide = animate(
            box,
            [{ transform: `translate(${x}px, ${y}px)` }, { transform: "none" }],
            { duration, easing: ease, fill: "backwards" },
          );
          slides.add(slide);
          return motion.concat(slide);
        },
        enter: (box, ctx) => turn(box, ctx, " ", ctx.mover.textContent ?? ""),
        exit: (box, ctx) => turn(box, ctx, ctx.mover.textContent ?? "", " "),
      },
    },
  };
}
