import React from "react";
import { arc, motion } from "motion/react";
import { blur } from "torph/plugins/blur";
import { slot } from "torph/plugins/slot";
import { TextMorph } from "torph/react";
import { useBeats, useClock, useCue, type Cues } from "../clock";
import styles from "../styles.module.scss";
import type { Example } from "./type";

const TRACK = [blur()];
const TIME = [slot()];
// Shared, so its memory of which side to bulge toward survives renders. `arc` curves only `x` and `y`.
const ARC = arc({ strength: 0.75 });

// One shape behind the sun, turned as a whole: a stack of touching bands, each one colour for good,
// starting a quarter of the side above the cover so it fills the cover however it's turned. A cover
// sets each band's height in % of the side; a band it doesn't use is 0 tall. The stripes wait below
// the cover at full size, so nothing ever grows out of a line or scrolls past.
const STRIPE = 150 / 9;
const SKY = 0; // the sun cover's sky
const SEA = 1; // the sun cover's sea
const DARK = 2; // the first stripe, that grows into the moon cover's sky
const PEEK = 3; // the mid grey, that comes out from behind the light stripe below it
const LIGHT = 4; // the second stripe, that grows into the moon cover's sea
const BANDS = [
  "#3a3a3a",
  "#262626",
  "#2e2e2e",
  "#3a3a3a",
  "#444",
  ...Array.from({ length: 7 }, (_, i) => (i % 2 ? "#444" : "#2e2e2e")),
];
const STRIPES = BANDS.flatMap((_, i) =>
  i === SKY || i === SEA || i === PEEK ? [] : [i],
);
const stack = (set: Record<number, number>) => {
  const striped = Object.fromEntries(STRIPES.map((i) => [i, STRIPE]));
  return BANDS.map((_, i) => ({ ...striped, ...set })[i] ?? 0);
};
type Cover = {
  sun: { x: number; y: number; size: number; color: string };
  turn: number;
  stack: number[];
};
type Track = {
  title: string;
  artist: string;
  cover: Cover;
  length: number;
};
// Each cover is drawn: a sun on a horizon, stripes, a moon over the sea.
const CUES: Cues<Track> = [
  [
    0,
    {
      title: "Rolling in the Digits",
      artist: "Odele",
      cover: {
        sun: { x: 50, y: 62, size: 44, color: "#fff" },
        turn: 0,
        // Sky down to the horizon, then sea.
        stack: stack({ [SKY]: 87, [SEA]: 63 }),
      },
      length: 214,
    },
  ],
  [
    2.5,
    {
      title: "Shape of Glyph",
      artist: "Ed Serif",
      cover: {
        sun: { x: 30, y: 35, size: 28, color: "#fff" },
        turn: -45,
        stack: stack({}),
      },
      length: 187,
    },
  ],
  [
    5,
    {
      title: "Don't Stop Morphin'",
      artist: "Journey to the Baseline",
      cover: {
        sun: { x: 70, y: 30, size: 32, color: "#fff" },
        turn: 0,
        // The first stripe grows into the sky and the second into the sea, the mid grey between.
        stack: stack({ [DARK]: 80, [PEEK]: 15, [LIGHT]: 55 }),
      },
      length: 242,
    },
  ],
];
const clock = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;

const Demo = () => {
  const { beat } = useClock();
  const { title, artist, cover, length } = useCue(CUES);
  const duration = useBeats(1);
  const tick = useBeats(0.4);
  const coverRef = React.useRef<HTMLDivElement>(null);
  const [side, setSide] = React.useState(0);
  React.useEffect(() => {
    const element = coverRef.current;
    if (!element) return;
    const observer = new ResizeObserver(() => setSide(element.offsetWidth));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  const move = {
    ease: [0.455, 0.03, 0.515, 0.955],
    duration: duration / 1000,
  } as const;
  // Two seconds a beat, from the start of each track.
  const start = beat >= 5 ? 5 : beat >= 2.5 ? 2.5 : 0;
  const elapsed = 41 + Math.floor((beat - start) * 2);
  return (
    <div className={styles.mini}>
      <div className={styles.bar}>
        <div ref={coverRef} className={styles.cover}>
          {side > 0 && (
            <motion.span
              className={styles.coverLayer}
              initial={false}
              animate={{ rotate: cover.turn }}
              transition={move}
            >
              <span className={styles.coverStack}>
                {BANDS.map((color, i) => (
                  <motion.span
                    key={i}
                    className={styles.coverBand}
                    style={{ backgroundColor: color }}
                    initial={false}
                    animate={{ height: (cover.stack[i]! / 100) * side }}
                    transition={move}
                  />
                ))}
              </span>
            </motion.span>
          )}
          {side > 0 && (
            <motion.span
              className={styles.sun}
              initial={false}
              animate={{
                x: (cover.sun.x / 100) * side,
                y: (cover.sun.y / 100) * side,
                width: `${cover.sun.size}%`,
                height: `${cover.sun.size}%`,
                backgroundColor: cover.sun.color,
              }}
              transition={{
                ...move,
                duration: move.duration * 1.5,
                path: ARC,
              }}
            />
          )}
        </div>
        <div className={styles.miniMeta}>
          <TextMorph
            className={styles.miniTitle}
            plugins={TRACK}
            duration={duration}
          >
            {title}
          </TextMorph>
          <TextMorph
            className={styles.miniArtist}
            plugins={TRACK}
            duration={duration}
          >
            {artist}
          </TextMorph>
        </div>
        <div className={styles.miniProgress}>
          <TextMorph plugins={TIME} duration={tick}>
            {clock(elapsed)}
          </TextMorph>
          <span className={styles.track}>
            <span style={{ width: `${(elapsed / length) * 100}%` }} />
          </span>
          <TextMorph plugins={TIME} duration={tick}>
            {`−${clock(length - elapsed)}`}
          </TextMorph>
        </div>
      </div>
    </div>
  );
};

export const player: Example = {
  id: "player",
  title: "Mini player",
  plugins: ["blur", "slot"],
  beats: 7.5,
  Demo,
};
