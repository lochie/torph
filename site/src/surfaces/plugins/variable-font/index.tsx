import React from "react";
import { DEFAULT_TEXT_MORPH_OPTIONS } from "torph";
import { variableFont } from "torph/plugins/variable-font";
import { TextMorph } from "torph/react";
import card from "../styles.module.scss";
import styles from "./styles.module.scss";

const WAVE = [variableFont({ variant: "wave", width: 125 })];
const ITALIC = [variableFont({ variant: "italic", width: 115 })];

const Specimen = ({
  words,
  faces,
  plugins,
  note,
}: {
  words: [string, string];
  faces: [string, string];
  plugins: typeof WAVE;
  note: string;
}) => {
  const [second, setSecond] = React.useState(false);
  const value = words[second ? 1 : 0];
  return (
    <button
      type="button"
      className={card.stage}
      onClick={() => setSecond(!second)}
      aria-label={value + ". " + note + ". Show " + words[second ? 0 : 1]}
    >
      <span className={styles.sample} aria-hidden="true">
        {faces.map((face) => (
          <span
            key={face}
            className={face}
            style={{
              maskPosition: second ? "0% 50%" : "100% 50%",
              transitionDuration: DEFAULT_TEXT_MORPH_OPTIONS.duration + "ms",
              transitionTimingFunction: DEFAULT_TEXT_MORPH_OPTIONS.ease,
            }}
          >
            <TextMorph plugins={plugins}>{value}</TextMorph>
          </span>
        ))}
      </span>
      <span className={card.note}>{note}</span>
    </button>
  );
};

export const VariableFontDemo = () => (
  <>
    <Specimen
      words={["listen", "silent"]}
      faces={[styles.light, styles.heavy]}
      plugins={WAVE}
      note="variableFont() · Wave · 300 ↔ 900"
    />
    <Specimen
      words={["The eyes", "They see"]}
      faces={[styles.sans, styles.serif]}
      plugins={ITALIC}
      note="variableFont() · Italic · Sans ↔ Serif"
    />
  </>
);
