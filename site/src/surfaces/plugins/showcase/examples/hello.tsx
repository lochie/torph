import { wave } from "torph/plugins/wave";
import { TextMorph } from "torph/react";
import { useBeats, useCue } from "../clock";
import styles from "../styles.module.scss";
import type { Example } from "./type";

const PLUGINS = [wave()];
const CUES = [
  [0, "Hello"],
  [1.5, "Bonjour"],
  [3, "Hola"],
  [4.5, "こんにちは"],
] as const;

const Demo = () => (
  <TextMorph className={styles.word} plugins={PLUGINS} duration={useBeats(0.9)}>
    {useCue(CUES)}
  </TextMorph>
);

export const hello: Example = {
  id: "hello",
  title: "Greeting",
  plugins: ["wave"],
  beats: 6,
  Demo,
};
