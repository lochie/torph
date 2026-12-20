import { BASE_DEFAULTS } from "../../lib/utils/types";
import type { EquationMotion } from "./motion";
export type DerivationOptions = {
  element: HTMLElement;
  steps: readonly string[];
  variant?: EquationMotion;
  duration?: number;
  ease?: string;
  onStep?: (index: number) => void;
};

type Renderer = {
  draw(next: number, previous: number | undefined, duration: number): void;
  destroy(): void;
};
export function playback(
  { steps, duration = BASE_DEFAULTS.duration, onStep }: DerivationOptions,
  mount: () => Renderer,
) {
  if (!Number.isFinite(duration) || duration < 0)
    throw new RangeError("Invalid duration");
  if (!steps.length) throw new RangeError("Supply at least one step");
  const count = steps.length;
  let index = 0,
    timer: ReturnType<typeof setTimeout> | undefined,
    destroyed = false;

  const { draw, destroy } = mount();
  try {
    draw(0, undefined, duration);
  } catch (error) {
    destroy();
    throw error;
  }
  function pause() {
    clearTimeout(timer);
    timer = undefined;
  }
  function go(next: number) {
    if (destroyed) return;
    if (!Number.isInteger(next) || next < 0 || next >= count)
      throw new RangeError("Unknown step");
    pause();
    if (next === index) return;
    draw(next, index, duration);
    index = next;
    onStep?.(index);
  }
  function play(hold = 1200) {
    if (destroyed || count < 2) return;
    if (!Number.isFinite(hold) || hold < 0)
      throw new RangeError("Invalid hold");
    pause();
    const advance = () => {
      const next = index === count - 1 ? 0 : index + 1;
      draw(next, index, duration);
      index = next;
      timer =
        next < count - 1 ? setTimeout(advance, duration + hold) : undefined;
      onStep?.(index);
    };
    advance();
  }
  return {
    set duration(ms: number) {
      if (!Number.isFinite(ms) || ms < 0)
        throw new RangeError("Invalid duration");
      duration = ms;
    },
    get duration() {
      return duration;
    },
    get index() {
      return index;
    },
    get playing() {
      return timer !== undefined;
    },
    go,
    play,
    pause,
    next: () => go(Math.min(index + 1, count - 1)),
    back: () => go(Math.max(index - 1, 0)),
    destroy() {
      if (destroyed) return;
      destroyed = true;
      pause();
      destroy();
    },
  };
}
