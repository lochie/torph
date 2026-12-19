import { classic } from "../../lib/text-morph/plugins";
import type { TorphPlugin } from "../../lib/text-morph/plugin";
import { parseEasing } from "../../lib/utils/easing";
import { independentLetters } from "../letters";
import { fly, steps, type Route } from "./routes";

export type FlockOptions = {
  /** Maximum clearance in line heights. At zero, switch in place. */
  height?: number;
  /** Follow letters across words. False keeps Classic's grouping. */
  letters?: boolean;
  /** Fix a flight pattern for repeatable playback. Omit to vary it on every update. */
  seed?: number;
};

type Plan = {
  from: string;
  to: string;
  frames: Map<HTMLElement, Keyframe[]>;
  routes?: Route[];
  offsets: number[];
  start: number;
  end: number;
  animation?: Animation;
};

/** Letters peel off in waves, pass on separate tracks and settle into place. */
export function flock({
  height = 1.3,
  letters = true,
  seed,
}: FlockOptions = {}): TorphPlugin<Plan> {
  const clearance = Number.isFinite(height) ? Math.max(0, height) : 1.3;
  const active = new WeakMap<HTMLElement, Plan>();
  // WebKit's compositor can advance transforms during a single update while the animation clock stands still.
  const syncTransforms =
    typeof globalThis.CSS?.supports === "function" &&
    "CSSPropertyRule" in globalThis &&
    CSS.supports("-webkit-nbsp-mode", "space");
  const property = syncTransforms ? "--torph-flock" : "transform";
  return {
    ...classic(),
    ...(letters && independentLetters),
    name: "flock",
    key: `${clearance}:${letters}:${seed ?? "auto"}`,
    css: syncTransforms
      ? `
      @property --torph-flock {
        syntax: "<transform-list>";
        inherits: false;
        initial-value: translate(0px);
      }
      @property --torph-flight-step {
        syntax: "<number>";
        inherits: false;
        initial-value: -1;
      }
      [torph-flock][torph-moving] { transform: var(--torph-flock); }
    `
      : undefined,
    read(root, _style, { from, to }) {
      const last = active.get(root);
      const next: Plan = {
        from,
        to,
        frames: new Map(),
        offsets: [],
        start: 0,
        end: steps,
      };
      const effect = last?.animation?.effect as
        | KeyframeEffect
        | null
        | undefined;
      const progress = effect?.getComputedTiming().progress;
      // Reversing in flight retraces the current formation, including a second reversal.
      if (
        last?.routes &&
        last.from === to &&
        last.to === from &&
        progress != null &&
        progress >= 0 &&
        progress < 1
      ) {
        const i = Math.max(
          1,
          last.offsets.findIndex((o) => o >= progress),
        );
        const a = last.offsets[i - 1]!,
          b = last.offsets[i]!;
        const fraction = (i - 1 + (progress - a) / (b - a)) / steps;
        next.routes = last.routes;
        next.start = last.start + (last.end - last.start) * fraction;
        // A busy frame can still show the previous pose. Read the step interpolated with it.
        if (syncTransforms && effect?.target) {
          const step = parseFloat(
            getComputedStyle(effect.target).getPropertyValue(
              "--torph-flight-step",
            ),
          );
          if (step >= 0 && step <= steps) next.start = step;
        }
        next.end = last.end === steps ? 0 : steps;
      }
      active.set(root, next);
      return next;
    },
    teardown(root) {
      active.delete(root);
    },
    plan(paths, { state, include, line, ease }) {
      const text = paths.filter(
        (p) => p.kind === "text" && p.box.textContent?.trim(),
      );
      if (!text.length) return;
      // Do not fly through a crowded paragraph or a zero-height corridor.
      if (text.length <= 64 && clearance > 0 && line.height > 0) {
        state.routes ??= fly(text, line.height, clearance, seed);
      }
      if (
        !state.routes ||
        state.routes.some((r) => r.poses.some((p) => p.scale < 0.3))
      ) {
        state.routes = undefined;
        for (const { box, from, to } of text) {
          if (from.x === to.x && from.y === to.y) continue;
          include(box);
          const start = `translate(${from.x - to.x}px, ${from.y - to.y}px)`;
          state.frames.set(box, [
            { transform: start, opacity: 1 },
            { transform: start, opacity: 0, offset: 0.55 },
            { transform: "none", opacity: 0, offset: 0.56 },
            { transform: "none", opacity: 1 },
          ]);
        }
        return;
      }
      const easing = parseEasing(ease);
      // Spread the climb and the crossing over more of a fast ease-out.
      const fast = easing && easing(0.5) > 0.9;
      const times = Array.from({ length: steps + 1 }, (_, i) => {
        const t = i / steps;
        return fast && i > 0 && i < steps ? 0.84 * easing(t) + 0.16 * t : t;
      });
      state.offsets = times.every((t, i) => !i || t > times[i - 1]!)
        ? times
        : times.map((_, i) => i / steps);
      for (const { path, poses } of state.routes) {
        const target = poses[state.end]!;
        if (
          poses.every(
            (p) => p.scale === 1 && p.y === target.y && p.x === target.x,
          )
        )
          continue;
        include(path.box);
        const frames = state.offsets.map((offset, i) => {
          const index = state.start + (state.end - state.start) * (i / steps);
          const lo = Math.max(0, Math.min(steps - 1, Math.floor(index)));
          const a = poses[lo]!,
            b = poses[lo + 1]!;
          const mix = (x: number, y: number) => x + (y - x) * (index - lo);
          const x = mix(a.x, b.x) - target.x,
            y = mix(a.y, b.y) - target.y;
          const turn = mix(a.turn, b.turn),
            scale = mix(a.scale, b.scale);
          return {
            ...(syncTransforms && { "--torph-flight-step": index }),
            [property]:
              !syncTransforms && i === steps
                ? "none"
                : `translate(${x}px, ${y}px) rotate(${turn}deg) scale(${scale})`,
            offset,
          };
        });
        state.frames.set(path.box, frames);
      }
    },
    animate: {
      text: {
        persist: (box, { state, animate, duration, ease }) => {
          const frames = state.frames.get(box);
          if (!frames) return;
          if (syncTransforms)
            box.toggleAttribute("torph-flock", !!state.routes);
          const animation = animate(box, frames, {
            duration,
            easing: ease,
            fill: "backwards",
          });
          if (!state.animation) {
            state.animation = animation;
            const release = () => {
              state.routes = undefined;
              state.animation = undefined;
              state.frames.clear();
            };
            animation.finished.then(release, release);
          }
          return [animation];
        },
        enter: (box, { animate, duration, ease }) => {
          if (!box.textContent?.trim()) return;
          return [
            animate(
              box,
              [{ opacity: 0 }, { opacity: 0, offset: 0.9 }, { opacity: 1 }],
              { duration, easing: ease, fill: "backwards" },
            ),
          ];
        },
        exit: (box, { animate, duration, ease }) => {
          if (!box.textContent?.trim()) return;
          return [
            animate(
              box,
              [{ opacity: 1 }, { opacity: 0, offset: 0.3 }, { opacity: 0 }],
              { duration, easing: ease, fill: "both" },
            ),
          ];
        },
      },
    },
  };
}
