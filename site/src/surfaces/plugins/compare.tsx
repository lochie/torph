import React from "react";
import type { TorphPlugin } from "torph";
import { TextMorph } from "torph/react";

import styles from "./styles.module.scss";

/** The card's plugin, so a stage with no note of its own is labelled with it. */
export const PluginName = React.createContext<string | null>(null);

const useLabel = (note?: string) => {
  const name = React.useContext(PluginName);
  return note ?? (name && `${name}()`);
};

type Look = {
  plugins: readonly TorphPlugin[];
  duration?: number;
  /** In the monospace font. */
  mono?: boolean;
  /** Smaller monospace, for a few lines of code. */
  code?: boolean;
};

export const Rows = ({
  value,
  plugins,
  duration,
  mono,
  code,
}: Look & { value: string }) => {
  const morph = [
    styles.morph,
    (mono || code) && styles.mono,
    code && styles.code,
  ]
    .filter(Boolean)
    .join(" ");
  return (
    <>
      <TextMorph className={morph} duration={duration} plugins={plugins}>
        {value}
      </TextMorph>
    </>
  );
};

/** Values that a click steps through; `note` names the variant when a card shows several. */
export const Compare = ({
  values,
  note,
  ...look
}: Look & { values: string[]; note?: string }) => {
  const [index, setIndex] = React.useState(0);
  const label = useLabel(note);
  return (
    <button
      type="button"
      className={styles.stage}
      onClick={() => setIndex((i) => (i + 1) % values.length)}
      aria-label="Next value"
    >
      <Rows value={values[index]!} {...look} />
      {label && <span className={styles.note}>{label}</span>}
    </button>
  );
};

/** As `Compare`, for a value that changes by itself. */
export const Live = ({
  value,
  note,
  ...look
}: Look & { value: string; note?: string }) => {
  const label = useLabel(note);
  return (
    <div className={styles.stage} data-live="">
      <Rows value={value} {...look} />
      {label && <span className={styles.note}>{label}</span>}
    </div>
  );
};
