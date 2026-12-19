import { classic } from "../../lib/text-morph/plugins";
import type { TorphPlugin } from "../../lib/text-morph/plugin";
import { independentLetters } from "../letters";

export type WeaveOptions = {
  /** Maximum arc height, in line heights. */
  height?: number;
  /** Follow individual letters, even when they move between words. */
  letters?: boolean;
};

/** Text moving in opposite directions passes on opposite sides of the line. */
export function weave({
  height = 0.55,
  letters = true,
}: WeaveOptions = {}): TorphPlugin<number> {
  height = Math.max(0, height);
  const stagger = (index: number, length: number, duration: number) =>
    letters && height > 0
      ? Math.min(1, index / (length - 1)) * duration * 0.32
      : 0;
  return {
    ...classic(),
    ...(letters && independentLetters),
    name: "weave",
    key: `${height}:${letters}`,
    animate: {
      text: {
        ...(letters && {
          enter: (box, { index, state, duration, ease, animate }) => {
            const delay = stagger(index, state, duration);
            return [
              animate(
                box,
                [
                  {
                    transform: `translateY(${height}em) rotate(-12deg) scale(0.75)`,
                    opacity: 0,
                  },
                  { transform: "none", opacity: 1 },
                ],
                {
                  duration: duration - delay,
                  delay,
                  easing: ease,
                  fill: "backwards",
                },
              ),
            ];
          },
          exit: (box, { duration, ease, animate }) => [
            animate(
              box,
              [
                { transform: "none", opacity: 1 },
                {
                  transform: `translateY(-${height}em) rotate(12deg) scale(0.75)`,
                  opacity: 0,
                },
              ],
              { duration: duration * 0.55, easing: ease, fill: "both" },
            ),
          ],
        }),
        persist: (
          box,
          { delta, from, line, index, state, duration, ease, animate },
        ) => {
          const x = delta.x + (from?.tx ?? 0);
          const y = delta.y + (from?.ty ?? 0);
          const distance = Math.hypot(x, y);
          if (!distance || !box.textContent?.trim()) return;
          const lift = height * line.height;
          // Short hops stay low. Offset the crests so a moving word fans out.
          const lane = letters ? 0.82 + 0.18 * Math.cos(index * 2.4) : 1;
          const bend = Math.min(letters ? 1 : 0.5, (lift * lane) / distance);
          const delay =
            from?.tx || from?.ty ? 0 : stagger(index, state, duration);
          const frames = Array.from({ length: 17 }, (_, i) => {
            const t = i / 16;
            const arc = 4 * t * (1 - t) * bend;
            const dx = x * (1 - t) - y * arc;
            const dy = y * (1 - t) + x * arc;
            const lean = 14 * Math.sin(2 * Math.PI * t) * arc * Math.sign(x);
            const pose =
              letters && arc
                ? ` rotate(${lean}deg) scale(${1 - 0.22 * arc})`
                : "";
            return { transform: `translate(${dx}px, ${dy}px)` + pose };
          });
          return [
            animate(box, frames, {
              duration: duration - delay,
              delay,
              easing: ease,
              fill: "backwards",
            }),
          ];
        },
      },
    },
  };
}
