import { classic } from "../../lib/text-morph/plugins";
import type { TorphPlugin } from "../../lib/text-morph/plugin";

export type InflateOptions = {
  /** How far past full size a letter swells, as a share of its size. */
  overshoot?: number;
  /** Delay between letters, as a share of the duration. */
  stagger?: number;
};

/** Letter by letter, text inflates in past full size and settles; old text swells and pops away. */
export function inflate({
  overshoot = 0.2,
  stagger = 0.1,
}: InflateOptions = {}): TorphPlugin {
  const delay = (index: number, count: number, duration: number) =>
    index * Math.min(stagger, 0.3 / Math.max(1, count - 1)) * duration;
  const swell = `${1 + overshoot}`;

  return {
    ...classic(),
    name: "inflate",
    key: `${overshoot}\u0000${stagger}`,
    letters: true,
    runs: { claim: () => true },
    animate: {
      text: {
        // The `scale` property, not `transform`: it stacks on the slide rather than replacing it.
        enter: (box, { delta, from, duration, index, arriving, animate }) => [
          animate(
            box,
            [
              {
                transform: `translate(${delta.x + (from?.tx ?? 0)}px, ${delta.y + (from?.ty ?? 0)}px)`,
                scale: "0",
                opacity: 0,
              },
              { scale: swell, opacity: 1, offset: 0.6 },
              { transform: "none", scale: "1" },
            ],
            {
              duration,
              delay: delay(index, arriving, duration),
              easing: "cubic-bezier(0.3, 0.7, 0.4, 1)",
              fill: "backwards",
            },
          ),
        ],
        // All at once: a quick swell, then gone, out of the way of what arrives.
        exit: (box, { delta, duration, animate }) => [
          animate(
            box,
            [
              { scale: "1", offset: 0 },
              { scale: swell, opacity: 1, offset: 0.4 },
              {
                transform: `translate(${delta.x}px, ${delta.y}px)`,
                scale: "0",
                opacity: 0,
                offset: 1,
              },
            ],
            { duration: duration * 0.5, easing: "ease-in", fill: "both" },
          ),
        ],
      },
    },
  };
}
