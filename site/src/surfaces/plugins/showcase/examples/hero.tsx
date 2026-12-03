import type { TorphPlugin } from "torph";
import { mask } from "torph/plugins/mask";
import { TextMorph } from "torph/react";
import { useBeats, useCue } from "../clock";
import styles from "../styles.module.scss";
import type { Example } from "./type";

const MASK = mask();
// The product words in the accent: each its own box, kept at rest so the colour stays, moving as mask() moves text.
const accent: TorphPlugin = {
  name: "accent",
  claim: (word) => word === "wallet" || word === "account",
  segment: (word, { id }) => [{ id: id(word), string: word, kind: "accent" }],
  boxes: () => true,
  read: MASK.read,
  idle: MASK.idle,
  kinds: { accent: MASK.animate!.text! },
  css: `[torph-kind="accent"] { color: var(--primary); }`,
};
const PLUGINS = [accent, MASK];
const CUES = [
  [0, "The wallet for\neveryday money"],
  [1.5, "The wallet for\neveryday savings"],
  [3, "The account for\nyour savings"],
  [4.5, "The account for\nyour whole family"],
] as const;

const Demo = () => (
  <TextMorph
    className={styles.poster}
    plugins={PLUGINS}
    duration={useBeats(1.1)}
  >
    {useCue(CUES)}
  </TextMorph>
);

export const hero: Example = {
  id: "hero",
  title: "Hero",
  plugins: ["mask"],
  beats: 6,
  Demo,
};
