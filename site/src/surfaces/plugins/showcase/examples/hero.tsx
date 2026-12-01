import { classic } from "torph";
import { mask } from "torph/plugins/mask";
import { TextMorph } from "torph/react";
import { useBeats, useCue } from "../clock";
import styles from "../styles.module.scss";
import type { Example } from "./type";

const PLUGINS = [mask(), ...classic()];
const CUES = [
  [0, "The wallet for\neveryday money"],
  [1.5, "The wallet for\neveryday savings"],
  [3, "The account for\nyour savings"],
  [4.5, "The account for\nyour whole family"],
] as const;

const Demo = () => (
  <div className={styles.fill} style={{ background: "#ffe14d" }}>
    <TextMorph
      className={styles.poster}
      plugins={PLUGINS}
      duration={useBeats(1.1)}
    >
      {useCue(CUES)}
    </TextMorph>
  </div>
);

export const hero: Example = {
  id: "hero",
  title: "Hero",
  plugins: ["mask"],
  bg: "#ffe14d",
  beats: 6,
  Demo,
  code: `import { classic } from "torph";
import { mask } from "torph/plugins/mask";
import { TextMorph } from "torph/react";

const PLUGINS = [mask(), ...classic()];

export function Hero({ headline }) {
  // "The wallet for\\neveryday money": a "\\n" breaks the line.
  return (
    <TextMorph as="h1" plugins={PLUGINS}>
      {headline}
    </TextMorph>
  );
}`,
};
