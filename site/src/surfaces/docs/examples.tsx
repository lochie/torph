import React from "react";
import { classic, type TorphPlugin } from "torph";
import { blur } from "torph/plugins/blur";
import { countup } from "torph/plugins/countup";
import { odometer } from "torph/plugins/odometer";
import { trend } from "torph/plugins/trend";
import { TextMorph } from "torph/react";

import styles from "./styles.module.scss";

const Stage = ({
  values,
  plugins,
  duration,
  ease,
  debug,
  note,
}: {
  values: string[];
  plugins?: readonly TorphPlugin[];
  duration?: number;
  ease?: React.ComponentProps<typeof TextMorph>["ease"];
  debug?: boolean;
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
        debug={debug}
      >
        {values[index]!}
      </TextMorph>
      {note && <span className={styles.note}>{note}</span>}
    </button>
  );
};

const Demo = ({
  children,
  grid,
}: {
  children: React.ReactNode;
  grid?: boolean;
}) => (
  <div className={grid ? `${styles.demo} ${styles.grid}` : styles.demo}>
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

const FIGURES = ["$1,204.00", "$1,318.50", "$982.10", "$12,040.00"];
const LOOKS = [
  ["odometer", [odometer()]],
  ["countup", [countup()]],
  ["trend", [trend()]],
  ["blur", [blur()]],
] as const;

export const NumberLooksDemo = () => (
  <Demo grid>
    {LOOKS.map(([name, plugins]) => (
      <Stage
        key={name}
        values={FIGURES}
        plugins={plugins}
        note={`[${name}()]`}
      />
    ))}
  </Demo>
);

const SHIP = ["Ship faster", "Ship smarter", "Ship it"];

export const DebugDemo = () => (
  <Demo>
    <Stage values={SHIP} debug note="debug" />
  </Demo>
);

export const SpringDemo = () => (
  <Demo grid>
    <Stage values={SHIP} note="the default curve" />
    <Stage
      values={SHIP}
      ease={{ stiffness: 200, damping: 20 }}
      note="{ stiffness: 200, damping: 20 }"
    />
  </Demo>
);

export const LinesDemo = () => (
  <Demo>
    <Stage
      values={[
        "Design it.\nBuild it.\nShip it.",
        "Plan it.\nMake it.\nLaunch it.",
      ]}
    />
  </Demo>
);

const AT_ONCE = [blur({ stagger: 0 })];

export const OverrideDemo = () => (
  <Demo grid>
    <Stage values={SHIP} plugins={[blur()]} note="[blur()]" />
    <Stage values={SHIP} plugins={AT_ONCE} note="[blur({ stagger: 0 })]" />
  </Demo>
);

export const EngineAloneDemo = () => (
  <Demo grid>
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
    <Stage values={SAVING} plugins={[pop]} note="[pop]" />
  </Demo>
);

const FILES = ["Saving 3 files", "Saved 3 files", "Saved 12 files"];

export const ExtendDemo = () => (
  <Demo grid>
    <Stage values={FILES} plugins={[pop]} note="[pop]" />
    <Stage
      values={FILES}
      plugins={[{ ...classic(), ...pop }]}
      note="[{ ...classic(), ...pop }]"
    />
  </Demo>
);
