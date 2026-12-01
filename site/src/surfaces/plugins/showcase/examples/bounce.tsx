import { classic } from "torph";
import { squash } from "torph/plugins/squash";
import { TextMorph } from "torph/react";
import { useBeats, useCue } from "../clock";
import { Pop } from "../pop";
import styles from "../styles.module.scss";
import type { Example } from "./type";

const PLUGINS = [squash(), ...classic()];
const INK = { fill: "#fff", rim: "#2135ff", shadow: "#0b1580" };
const CUES = [
  [0, "bounce"],
  [1.25, "hop"],
  [2.5, "splat!"],
  [3.75, "boing"],
] as const;

const Demo = () => (
  <div className={styles.fill} style={{ background: "#ff5a1f" }}>
    <div className={styles.burst} />
    <span className={`${styles.sticker} ${styles.bounceWord}`}>
      <Pop ink={INK} rim={16} depth={20}>
        <TextMorph plugins={PLUGINS} duration={useBeats(1)}>
          {useCue(CUES)}
        </TextMorph>
      </Pop>
    </span>
  </div>
);

export const bounce: Example = {
  id: "bounce",
  title: "Bounce",
  plugins: ["squash"],
  bg: "#ff5a1f",
  beats: 5,
  Demo,
  code: `import { classic } from "torph";
import { squash } from "torph/plugins/squash";
import { TextMorph } from "torph/react";

const PLUGINS = [squash(), ...classic()];

export function Bounce({ word }) {
  return <TextMorph plugins={PLUGINS}>{word}</TextMorph>;
}`,
};
