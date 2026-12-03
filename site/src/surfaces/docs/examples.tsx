import React from "react";
import { classic, type TorphPlugin } from "torph";
import { blur } from "torph/plugins/blur";
import { TextMorph } from "torph/react";

import styles from "./styles.module.scss";

const Stage = ({
  values,
  plugins,
  duration,
  ease,
  note,
}: {
  values: string[];
  plugins?: readonly TorphPlugin[];
  duration?: number;
  ease?: string;
  note?: string;
}) => {
  const [index, setIndex] = React.useState(0);
  return (
    <button
      type="button"
      className={styles.stage}
      onClick={() => setIndex((i) => (i + 1) % values.length)}
      aria-label="Next value"
    >
      <TextMorph
        className={styles.morph}
        plugins={plugins}
        duration={duration}
        ease={ease}
      >
        {values[index]!}
      </TextMorph>
      {note && <span className={styles.note}>{note}</span>}
    </button>
  );
};

const Demo = ({ children }: { children: React.ReactNode }) => (
  <div className={styles.demo}>
    {children}
    <span className={styles.hint}>Click to change</span>
  </div>
);

export const HelloDemo = () => (
  <Demo>
    <Stage values={["Hello world", "Hello there", "Goodbye world"]} />
  </Demo>
);

export const NumbersDemo = () => (
  <Demo>
    <Stage values={["$1,204.00", "$1,318.50", "$982.10", "$12,040.00"]} />
  </Demo>
);

const SHIP = ["Ship faster", "Ship smarter", "Ship it"];

export const OverrideDemo = () => (
  <Demo>
    <Stage values={SHIP} plugins={[blur()]} note="[blur()]" />
    <Stage
      values={SHIP}
      plugins={[{ ...blur(), letters: false }]}
      note="[{ ...blur(), letters: false }]"
    />
  </Demo>
);

export const EngineAloneDemo = () => (
  <Demo>
    <Stage values={SHIP} note="classic(), the default" />
    <Stage values={SHIP} plugins={[]} note="[]" />
  </Demo>
);

const pop: TorphPlugin = {
  name: "pop",
  animate: {
    text: {
      enter: (box, { delta, duration, ease, animate }) => [
        animate(
          box,
          [
            {
              transform: `translate(${delta.x}px, ${delta.y}px) scale(0)`,
              filter: "blur(8px)",
              opacity: 0,
            },
            { transform: "none", filter: "none", opacity: 1 },
          ],
          { duration, easing: ease, fill: "backwards" },
        ),
      ],
      exit: (box, { delta, duration, ease, animate }) => [
        animate(
          box,
          {
            transform: `translate(${delta.x}px, ${delta.y}px) scale(0)`,
            filter: "blur(8px)",
            opacity: 0,
            offset: 1,
          },
          { duration, easing: ease, fill: "both" },
        ),
      ],
    },
  },
};

const SAVING = ["Saving", "Saved", "Saved just now"];

export const PopDemo = () => (
  <Demo>
    <Stage values={SAVING} plugins={[pop]} />
  </Demo>
);

const FILES = ["Saving 3 files", "Saved 3 files", "Saved 12 files"];

export const ExtendDemo = () => (
  <Demo>
    <Stage values={FILES} plugins={[pop]} note="pop" />
    <Stage
      values={FILES}
      plugins={[{ ...classic(), ...pop }]}
      note="{ ...classic(), ...pop }"
    />
  </Demo>
);
