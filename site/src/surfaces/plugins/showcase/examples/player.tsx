import { blur } from "torph/plugins/blur";
import { slot } from "torph/plugins/slot";
import { TextMorph } from "torph/react";
import { useBeats, useClock, useCue, type Cues } from "../clock";
import styles from "../styles.module.scss";
import type { Example } from "./type";

const TRACK = [blur()];
const TIME = [slot()];

type Track = {
  title: string;
  artist: string;
  cover: string;
  length: number;
};
// Each cover is drawn: a sun on a horizon, stripes, a moon over the sea.
const CUES: Cues<Track> = [
  [
    0,
    {
      title: "Rolling in the Digits",
      artist: "Odele",
      cover:
        "radial-gradient(circle at 50% 62%, #fff 0 22%, transparent 23%), linear-gradient(#3a3a3a 0 62%, #262626 62%)",
      length: 214,
    },
  ],
  [
    2.5,
    {
      title: "Shape of Glyph",
      artist: "Ed Serif",
      cover:
        "radial-gradient(circle at 30% 35%, #fff 0 14%, transparent 15%), repeating-linear-gradient(-45deg, #2e2e2e 0 12%, #444 12% 24%)",
      length: 187,
    },
  ],
  [
    5,
    {
      title: "Don't Stop Morphin'",
      artist: "Journey to the Baseline",
      cover:
        "radial-gradient(circle at 70% 30%, #ddd 0 16%, transparent 17%), linear-gradient(#262626 0 55%, #3a3a3a 55% 70%, #4a4a4a 70%)",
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
  // Two seconds a beat, from the start of each track.
  const start = beat >= 5 ? 5 : beat >= 2.5 ? 2.5 : 0;
  const elapsed = 41 + Math.floor((beat - start) * 2);
  return (
    <div className={styles.mini}>
      <div className={styles.bar}>
        <div
          key={title}
          className={styles.cover}
          style={{ background: cover }}
        />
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
        <span className={styles.miniPlay}>
          <svg viewBox="0 0 24 24">
            <path d="M8 5v14M16 5v14" />
          </svg>
        </span>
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
