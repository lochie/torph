import React from "react";

const BEAT = 650; // ms
const STEPS = 4; // per beat

type Clock = {
  /** Beats into the loop, in quarter beats. */
  beat: number;
  /** Beats since the example started, unlooped. */
  total: number;
  beatMs: number;
  /** Design units (1000 to the frame's width) to CSS pixels. */
  unit: number;
};

const ClockContext = React.createContext<Clock>({
  beat: 0,
  total: 0,
  beatMs: BEAT,
  unit: 0.8,
});

export const useClock = () => React.useContext(ClockContext);

export const useBeats = (beats: number) => beats * useClock().beatMs;

export type Cues<T> = readonly (readonly [beat: number, value: T])[];

/** The value of the last cue the loop has reached. */
export const useCue = <T,>(cues: Cues<T>): T => {
  const { beat } = useClock();
  let value = cues[0]![1];
  for (const [at, next] of cues) if (beat >= at) value = next;
  return value;
};

/** Plays its example on a loop of `beats` while `playing`, holding where it was otherwise. */
export const Timeline = ({
  beats,
  playing,
  className,
  children,
}: {
  beats: number;
  playing: boolean;
  className?: string;
  children: React.ReactNode;
}) => {
  const ref = React.useRef<HTMLDivElement>(null);
  const [step, setStep] = React.useState(0);
  const [unit, setUnit] = React.useState(0.8); // the frame lays out at 800px: right before the observer reports

  React.useEffect(() => {
    const frame = ref.current;
    if (!frame) return;
    const observer = new ResizeObserver(([entry]) =>
      setUnit(entry!.contentRect.width / 1000),
    );
    observer.observe(frame);
    return () => observer.disconnect();
  }, []);

  const held = React.useRef(step);
  React.useEffect(() => {
    if (!playing) return;
    // Picks up from the step it paused on.
    const t0 = performance.now() - held.current * (BEAT / STEPS);
    let frame = 0;
    const tick = (now: number) => {
      const next = Math.max(0, Math.floor((now - t0) / (BEAT / STEPS)));
      held.current = next;
      setStep((prev) => (prev === next ? prev : next));
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [playing]);

  const clock = React.useMemo(
    () => ({
      beat: (step % (beats * STEPS)) / STEPS,
      total: step / STEPS,
      beatMs: BEAT,
      unit,
    }),
    [step, beats, unit],
  );

  return (
    <div ref={ref} className={className}>
      <ClockContext.Provider value={clock}>{children}</ClockContext.Provider>
    </div>
  );
};
