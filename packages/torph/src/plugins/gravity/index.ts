import type { TorphPlugin } from "../../lib/text-morph/plugin";

export type GravityOptions = {
  /** First rebound as a share of the fall, from 0 to 0.6. */
  bounce?: number;
  /** Stagger in reading order, reverse order, or shuffle on every update. */
  order?: "forward" | "reverse" | "random";
};

function fall(bounce: number) {
  // Flight time scales with the square root of the height.
  const velocity = Math.sqrt(bounce);
  const end = 1 + 2 * (velocity + bounce);
  const frames: Keyframe[] = [];
  const point = (at: number, y: number) =>
    frames.push({
      offset: at / end,
      transform: `translateY(${-y * 94}%)`,
      opacity: Math.min(1, at * 3),
    });
  for (let i = 0; i <= 8; i++) {
    const t = i / 8;
    point(t, 1 - t * t);
  }
  let start = 1;
  if (bounce)
    for (const speed of [velocity, bounce]) {
      for (let i = 1; i <= 8; i++) {
        const t = i / 8;
        point(start + 2 * speed * t, 4 * speed * speed * t * (1 - t));
      }
      start += 2 * speed;
    }
  frames[frames.length - 1]!.offset = 1;
  return frames;
}

type State = { root: HTMLElement; ranks?: Map<number, number[]> };

/** Incoming letters bounce on their baseline. Outgoing letters fall through it. */
export function gravity({
  bounce = 0.26,
  order = "random",
}: GravityOptions = {}): TorphPlugin<State> {
  const rebound = Number.isFinite(bounce)
    ? Math.min(0.6, Math.max(0, bounce))
    : 0.26;
  const drop = fall(rebound);
  const previous = new WeakMap<HTMLElement, number>();
  function rank(state: State, index: number, count: number) {
    if (count < 2) return 0;
    if (order === "forward") return index;
    if (order === "reverse") return count - index - 1;
    const orders = (state.ranks ??= new Map());
    let ranks = orders.get(count);
    if (!ranks) {
      // The departing and arriving sides share one permutation when their lengths match.
      ranks = Array.from({ length: count }, (_, i) => i);
      for (let i = count - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [ranks[i], ranks[j]] = [ranks[j]!, ranks[i]!];
      }
      const first = ranks.indexOf(0);
      if (first === previous.get(state.root)) {
        const other =
          (first + 1 + Math.floor(Math.random() * (count - 1))) % count;
        [ranks[first], ranks[other]] = [ranks[other]!, 0];
      }
      if (!orders.size) previous.set(state.root, ranks.indexOf(0));
      orders.set(count, ranks);
    }
    return ranks[index]!;
  }
  return {
    name: "gravity",
    key: order + ":" + rebound,
    read: (root) => ({ root }),
    letters: true,
    runs: {
      claim: (parts) =>
        parts.every((part) => !part.kind || part.kind === "text"),
    },
    animate: {
      text: {
        enter(box, { delta, duration, index, arriving, animate, ease, state }) {
          if (!duration || !box.textContent?.trim()) return [];
          const delay =
            (duration * 0.34 * rank(state, index, arriving)) /
            Math.max(1, arriving - 1);
          const time = {
            delay,
            duration: duration - delay,
            fill: "backwards",
          } as const;
          const motion = [animate(box, drop, time)];
          if (delta.x || delta.y)
            motion.push(
              animate(
                box,
                [
                  { transform: `translate(${delta.x}px,${delta.y}px)` },
                  { transform: "none" },
                ],
                { ...time, easing: ease, composite: "add" },
              ),
            );
          return motion;
        },
        exit(
          box,
          { duration, index, leaving, animate, line, delta, state, signal },
        ) {
          const opacity = Number(box.style.opacity || 1);
          if (!opacity || !duration || !box.textContent?.trim()) return [];
          const delay =
            (duration * 0.23 * rank(state, index, leaving)) /
            Math.max(1, leaving - 1);
          const exit = animate(
            box,
            Array.from({ length: 9 }, (_, i) => {
              const t = i / 8;
              return {
                opacity: opacity * (1 - t * t),
                transform: `translate(${delta.x * t}px,${(line.height + delta.y) * t * t}px) rotate(${(index % 2 ? 1 : -1) * t * t * 14}deg)`,
              };
            }),
            { delay, duration: duration * 0.39, fill: "both" },
          );
          const cancel = () => exit.cancel();
          const release = () => signal.removeEventListener("abort", cancel);
          signal.addEventListener("abort", cancel, { once: true });
          exit.finished.then(release, release);
          return [exit];
        },
      },
    },
  };
}
