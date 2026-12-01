import { classic } from "torph";
import { scramble } from "torph/plugins/scramble";
import { typewriter } from "torph/plugins/typewriter";
import { TextMorph } from "torph/react";
import { useBeats, useCue, type Cues } from "../clock";
import styles from "../styles.module.scss";
import type { Example } from "./type";

const TYPED = [typewriter({ keystroke: 40 }), ...classic()];
const HASH = [scramble(), ...classic()];

type Run = { command: string; hash: string; status: string; done: boolean };
const CUES: Cues<Run> = [
  [
    0,
    {
      command: "git push",
      hash: "a3f9c21",
      status: "Pushed to main",
      done: false,
    },
  ],
  [
    2.75,
    {
      command: "pnpm build",
      hash: "a3f9c21",
      status: "Built in 4.2s",
      done: false,
    },
  ],
  [
    5.5,
    {
      command: "pnpm deploy --prod",
      hash: "e81b07d",
      status: "Uploading 128 files",
      done: false,
    },
  ],
  [
    8.25,
    {
      command: "pnpm deploy --prod",
      hash: "e81b07d",
      status: "Pushed live",
      done: true,
    },
  ],
];

const Demo = () => {
  const { command, hash, status, done } = useCue(CUES);
  const duration = useBeats(1);
  return (
    <div className={styles.terminal}>
      <div className={styles.lights}>
        <i />
        <i />
        <i />
      </div>
      <div className={styles.prompt}>
        <span>~/torph $</span>
        <TextMorph plugins={TYPED}>{command}</TextMorph>
        <span className={styles.caret} />
      </div>
      <div className={styles.line}>
        <span>build</span>
        <TextMorph plugins={HASH} duration={duration}>
          {hash}
        </TextMorph>
      </div>
      <div className={styles.line} data-done={done || undefined}>
        <span>{done ? "✓" : "›"}</span>
        <TextMorph plugins={TYPED}>{status}</TextMorph>
      </div>
    </div>
  );
};

export const terminal: Example = {
  id: "terminal",
  title: "Terminal",
  plugins: ["typewriter", "scramble"],
  bg: "#ffa6c9",
  beats: 10,
  Demo,
  code: `import { classic } from "torph";
import { scramble } from "torph/plugins/scramble";
import { typewriter } from "torph/plugins/typewriter";
import { TextMorph } from "torph/react";

const TYPED = [typewriter(), ...classic()];
const HASH = [scramble(), ...classic()];

export function Terminal({ command, hash, status }) {
  return (
    <pre className="terminal">
      <TextMorph plugins={TYPED}>{command}</TextMorph>
      <TextMorph plugins={HASH}>{hash}</TextMorph>
      <TextMorph plugins={TYPED}>{status}</TextMorph>
    </pre>
  );
}`,
};
