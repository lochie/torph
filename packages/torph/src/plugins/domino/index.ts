import type { RunContext, TorphPlugin } from "../../lib/text-morph/plugin";
import { segmentText } from "../../lib/text-morph/utils/segment";

export type DominoOptions = {
  /** Which way the line falls. Auto follows the reading direction. */
  direction?: "auto" | "left" | "right";
};

const letters = [{ name: "domino", letters: true }];
const origin = "50% calc(50% + 0.35em)";
const tilt = 82;
type State = { rtl: boolean; cap: number; interrupted: boolean };

// The leading top corner reaches the next pivot at h·sin(angle) + w/2·cos(angle) = distance.
function contact(rect: DOMRect, next: DOMRect, height: number) {
  const half = rect.width / 2;
  const distance = Math.abs(next.left + next.width / 2 - rect.left - half);
  const reach = Math.hypot(height, half);
  if (!reach || distance >= reach) return tilt;
  const angle = Math.asin(distance / reach) - Math.atan2(half, height);
  return Math.max(0, Math.min(tilt, (angle * 180) / Math.PI));
}

function chain(
  boxes: HTMLElement[],
  ctx: RunContext<State>,
  entering: boolean,
  direction: NonNullable<DominoOptions["direction"]>,
) {
  const { rects, duration, ease, state, animate, signal } = ctx;
  // The engine updates dir after read(), between the outgoing and incoming layouts.
  const dir = entering ? boxes[0]?.parentElement?.dir : undefined;
  const rtl = dir === "rtl" || (dir !== "ltr" && state.rtl);
  const sign = (direction === "auto" ? rtl : direction === "left") ? -1 : 1;
  const rotate = (angle: number) => `rotate(${angle * sign}deg)`;
  const motion: Animation[] = [];
  // The engine splits exits at line breaks, but a single entrance can span several lines.
  const lines = new Map<number, number[]>();
  rects.forEach((rect, index) => {
    const top = entering ? rect.top : 0;
    const line = lines.get(top);
    if (line) line.push(index);
    else lines.set(top, [index]);
  });
  for (const line of lines.values()) {
    line.sort((a, b) => sign * (rects[a]!.left - rects[b]!.left));
    let elapsed = 0;
    const steps = line.map((i, n, row) => {
      const rect = rects[i]!;
      const next = row[n + 1];
      const angle =
        next === undefined
          ? tilt
          : contact(rect, rects[next]!, Math.max(1, rect.height * state.cap));
      const hit = Math.max(0.12, Math.sqrt(angle / tilt));
      const start = elapsed;
      elapsed += hit;
      return { box: boxes[i]!, start, angle, hit };
    });
    const beat =
      duration * Math.min(0.33, 0.46 / Math.max(1, steps.at(-1)!.start));
    for (const { box, start, angle, hit } of steps) {
      if (entering) {
        // An early reversal can cancel the only visible letters while their replacements wait.
        const delay = state.interrupted ? 0 : start * beat + duration * 0.28;
        motion.push(
          animate(
            box,
            [
              {
                transformOrigin: origin,
                transform: rotate(state.interrupted ? -12 : -68),
                opacity: state.interrupted ? 0.35 : 0,
              },
              { transformOrigin: origin, transform: rotate(0), opacity: 1 },
            ],
            {
              delay,
              duration: duration - delay,
              easing: ease,
              fill: "backwards",
            },
          ),
        );
        continue;
      }
      const frames: Keyframe[] = [
        { transformOrigin: origin, offset: 0, easing: ease },
      ];
      // Pin the contact keyframe to the neighbour's start, independently of the chosen easing.
      const opacity = box.style.opacity || 1;
      if (hit < 1)
        frames.push({
          offset: hit,
          transform: rotate(angle),
          opacity,
          easing: ease,
        });
      else frames.push({ offset: 0.72, opacity, easing: ease });
      frames.push({
        offset: 1,
        transformOrigin: origin,
        transform: rotate(tilt),
        opacity: 0,
      });
      motion.push(
        animate(box, frames, {
          delay: start * beat,
          duration: beat,
          fill: "both",
        }),
      );
    }
  }
  if (entering) return motion;
  const cancel = () => motion.forEach((animation) => animation.cancel());
  signal.addEventListener("abort", cancel, { once: true });
  return Promise.allSettled(motion.map((a) => a.finished)).then(() =>
    signal.removeEventListener("abort", cancel),
  );
}

/** Tip each line over in sequence, then raise its replacement. */
export function domino({
  direction = "auto",
}: DominoOptions = {}): TorphPlugin<State> {
  const readers = new WeakMap<HTMLElement, HTMLElement>();
  return {
    name: "domino",
    key: direction,
    letters: true,
    whole(value, { id, locale }) {
      return segmentText(value, locale, letters).map(({ string }) => ({
        string,
        id: id(),
      }));
    },
    read(root, style) {
      const reader = root.querySelector<HTMLElement>(":scope > [torph-sr]");
      if (reader) readers.set(root, reader);
      const size = parseFloat(style.fontSize);
      const line = parseFloat(style.lineHeight);
      return {
        interrupted: !!root.querySelector(":scope > [torph-exiting]"),
        rtl: style.direction === "rtl",
        cap: line > 0 && size > 0 ? (0.7 * size) / line : 0.6,
      };
    },
    teardown(root) {
      const reader = readers.get(root);
      readers.delete(root);
      if (!reader || !root.querySelector(":scope > [torph-item]")) return;
      for (const animation of root.getAnimations({ subtree: true })) {
        const target = (animation.effect as KeyframeEffect | null)?.target;
        if (target?.parentElement === root && target.hasAttribute("torph-item"))
          animation.cancel();
      }
      root.textContent = reader.textContent;
    },
    runs: {
      claim: () => true,
      exit: (boxes, ctx) => chain(boxes, ctx, false, direction),
      enter: (boxes, ctx) => chain(boxes, ctx, true, direction),
    },
  };
}
