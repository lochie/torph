import { scheduleFrame, cancelFrame } from "../../lib/text-morph/frame";
import { classic } from "../../lib/text-morph/plugins";
import type { TorphPlugin } from "../../lib/text-morph/plugin";

export type ScrambleOptions = {
  /** Characters to scramble through. */
  glyphs?: string;
  /** How often they change, in ms. */
  rate?: number;
  /** Delay between letters, as a share of the duration. */
  stagger?: number;
};

/** Letter by letter, arriving text scrambles into place and leaving text scrambles away. */
export function scramble({
  glyphs = "abcdefghijklmnopqrstuvwxyz0123456789",
  rate = 40,
  stagger = 0.08,
}: ScrambleOptions = {}): TorphPlugin {
  const pick = () => glyphs[Math.floor(Math.random() * glyphs.length)]!;
  const random = (text: string) =>
    text.length === 1 && /\S/.test(text) ? pick() : text.replace(/\S/g, pick);
  // Spread over at most half the duration, however many letters move on that side.
  const start = (index: number, count: number, duration: number) =>
    index * Math.min(stagger, 0.5 / Math.max(1, count - 1)) * duration;

  // One clock and one abort listener per morph, shared by entering and exiting letters.
  type Job = (elapsed: number) => boolean;
  const groups = new WeakMap<AbortSignal, Set<Job>>();
  function group(signal: AbortSignal) {
    const jobs = new Set<Job>();
    const began = performance.now();
    const tick = (now: number) => {
      const elapsed =
        signal.aborted || document.visibilityState === "hidden"
          ? Infinity
          : now - began;
      for (const job of jobs) if (job(elapsed)) jobs.delete(job);
      if (jobs.size) scheduleFrame(tick);
      else {
        groups.delete(signal);
        signal.removeEventListener("abort", stop);
      }
    };
    const stop = () => {
      cancelFrame(tick);
      tick(Infinity);
    };
    groups.set(signal, jobs);
    signal.addEventListener("abort", stop, { once: true });
    scheduleFrame(tick);
    return jobs;
  }

  const scrambling = (
    box: HTMLElement,
    text: string,
    from: number,
    until: number,
    signal: AbortSignal,
  ) =>
    new Promise<void>((resolve) => {
      const active = groups.get(signal);
      if (signal.aborted || (!active && document.visibilityState === "hidden"))
        return resolve();
      let last = -Infinity;
      (active ?? group(signal)).add((at) => {
        if (at >= until || !Number.isFinite(at)) {
          resolve();
          return true;
        }
        if (at >= from && at - last >= rate) {
          last = at;
          box.textContent = random(text);
        }
        return false;
      });
    });

  return {
    ...classic(),
    name: "scramble",
    key: `${glyphs}\u0000${rate}\u0000${stagger}`,
    letters: true,
    // Taken from group replacement, so a long replaced run still goes letter by letter.
    runs: { claim: () => true },
    animate: {
      text: {
        // Hidden until its turn, then scrambling until it locks on, in reading order.
        enter: (box, { mover, index, arriving, duration, signal, animate }) => {
          const text = mover.textContent ?? "";
          const appear = start(index, arriving, duration);
          animate(box, [{ opacity: 0 }, { opacity: 0 }], { duration: appear });
          return scrambling(
            mover,
            text,
            appear,
            appear + duration / 2,
            signal,
          ).then(() => {
            if (!signal.aborted) mover.textContent = text;
          });
        },
        // Scrambling from the start, each dropping out in turn; the engine removes it after.
        exit: (box, { index, leaving, duration, signal }) =>
          scrambling(
            box,
            box.textContent ?? "",
            0,
            start(index, leaving, duration) + duration / 4,
            signal,
          ),
      },
    },
  };
}
