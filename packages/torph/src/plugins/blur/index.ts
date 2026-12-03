import { classic } from "../../lib/text-morph/plugins";
import type { TorphPlugin } from "../../lib/text-morph/plugin";

// Critically damped: letters overshooting their place drew a visible snap as they came to rest.
const SPRING = { stiffness: 265, damping: 32.6 };

export type BlurOptions = {
  /** How out of focus a letter is as it arrives and leaves, as a CSS length. */
  amount?: string;
  /** How far a letter rises as it arrives and leaves, as a CSS length. */
  rise?: string;
  /** Each letter's delay after the one before, as a share of the duration. */
  stagger?: number;
};

/** Letter by letter, text rises into focus and blurs away upwards. */
export function blur({
  amount = "0.1em",
  rise = "0.35em",
  stagger = 0.15,
}: BlurOptions = {}): TorphPlugin {
  const filter = `blur(${amount})`;
  // Spread over at most 30% of the duration, however many letters move on that side.
  const delay = (index: number, count: number, duration: number) =>
    index * Math.min(stagger, 0.3 / Math.max(1, count - 1)) * duration;
  // No scale or rotate: Chrome draws a letter that does either from a bitmap until it rests, then sharpens it.
  const away = (x: number, y: number, side: "+" | "-") =>
    `translate(${x}px, calc(${y}px ${side} ${rise}))`;

  return {
    ...classic(),
    name: "blur",
    key: `${amount}\u0000${rise}\u0000${stagger}`,
    ease: SPRING,
    letters: true,
    // A word that would slide across the line blurs out and back in where it lands instead.
    maxShift: 3,
    // Taken from group replacement, so a long replaced run still goes letter by letter.
    runs: { claim: () => true },
    animate: {
      text: {
        enter: (
          box,
          { delta, from, duration, ease, index, arriving, animate },
        ) => [
          animate(
            box,
            [
              {
                // Straight up into its own place, not in from beside it; only an interrupted one carries on from where it was.
                transform: away(from?.tx ?? 0, delta.y + (from?.ty ?? 0), "+"),
                filter,
                opacity: 0,
              },
              { transform: "none", filter: "none", opacity: 1 },
            ],
            {
              duration,
              delay: delay(index, arriving, duration),
              easing: ease,
              fill: "backwards",
            },
          ),
        ],
        exit: (box, { delta, duration, ease, index, leaving, animate }) => [
          animate(
            box,
            {
              // Straight up from where it was: it doesn't drift sideways as the line closes up.
              transform: away(0, delta.y, "-"),
              filter,
              opacity: 0,
              offset: 1,
            },
            {
              duration,
              delay: delay(index, leaving, duration),
              easing: ease,
              fill: "both",
            },
          ),
        ],
      },
    },
  };
}
