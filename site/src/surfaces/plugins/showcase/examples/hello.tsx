import { classic } from "torph";
import { wave } from "torph/plugins/wave";
import { TextMorph } from "torph/react";
import { useBeats, useCue, type Cues } from "../clock";
import { Pop, type Ink } from "../pop";
import styles from "../styles.module.scss";
import type { Example } from "./type";

const PLUGINS = [wave(), ...classic()];
const CUES: Cues<[word: string, bg: string, ink: Ink]> = [
  [
    0,
    [
      "Hello",
      "#1f1147",
      { fill: "#ff7ac6", rim: "#ff2d55", shadow: "#5c0016" },
    ],
  ],
  [
    1.5,
    [
      "Bonjour",
      "#ff5a1f",
      { fill: "#ffe14d", rim: "#2135ff", shadow: "#0b1580" },
    ],
  ],
  [
    3,
    ["Hola", "#2135ff", { fill: "#d4ff3a", rim: "#ff2d8a", shadow: "#4a0030" }],
  ],
  [
    4.5,
    [
      "こんにちは",
      "#00b38f",
      { fill: "#fff", rim: "#ff5a1f", shadow: "#5a1a00" },
    ],
  ],
];

const Demo = () => {
  const [word, bg, ink] = useCue(CUES);
  return (
    <div className={styles.fill} style={{ background: bg }}>
      <div className={styles.dots} />
      <span className={`${styles.sticker} ${styles.helloWord}`}>
        <Pop ink={ink}>
          <TextMorph plugins={PLUGINS} duration={useBeats(0.9)}>
            {word}
          </TextMorph>
        </Pop>
      </span>
    </div>
  );
};

export const hello: Example = {
  id: "hello",
  title: "Greeting",
  plugins: ["wave"],
  bg: "#1f1147",
  beats: 6,
  Demo,
  code: `import { classic } from "torph";
import { wave } from "torph/plugins/wave";
import { TextMorph } from "torph/react";

const PLUGINS = [wave(), ...classic()];

export function Greeting({ word }) {
  return <TextMorph plugins={PLUGINS}>{word}</TextMorph>;
}`,
};
