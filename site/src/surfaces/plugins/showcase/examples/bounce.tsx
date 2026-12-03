import { squash } from "torph/plugins/squash";
import { TextMorph } from "torph/react";
import { useBeats, useCue } from "../clock";
import styles from "../styles.module.scss";
import type { Example } from "./type";

const PLUGINS = [squash()];
const CUES = [
  [0, "bounce"],
  [1.25, "hop"],
  [2.5, "splat!"],
  [3.75, "boing"],
] as const;

const Demo = () => (
  <TextMorph className={styles.word} plugins={PLUGINS} duration={useBeats(1)}>
    {useCue(CUES)}
  </TextMorph>
);

export const bounce: Example = {
  id: "bounce",
  title: "Bounce",
  plugins: ["squash"],
  beats: 5,
  Demo,
};
