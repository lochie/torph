import React from "react";
import { TextMorph } from "torph/react";
import { classic } from "torph";
import { blur } from "torph/plugins/blur";
import { choreography } from "torph/plugins/choreography";
import { dissolve } from "torph/plugins/dissolve";
import { squash } from "torph/plugins/squash";
import { wave } from "torph/plugins/wave";
import styles from "./inline.module.scss";

const VALUES = ["Dream", "Made", "Remake", "Maker"];
const PHASES = ["enter", "persist", "exit"] as const;
const CHOICES = {
  enter: [wave(), blur(), classic()],
  persist: [squash(), classic()],
  exit: [dissolve(), blur(), classic()],
};

export const Choreography = () => {
  const [index, setIndex] = React.useState(0);
  const [steps, setSteps] = React.useState({ enter: 0, persist: 0, exit: 0 });
  const plugins = React.useMemo(
    () => [
      choreography({
        enter: CHOICES.enter[steps.enter],
        persist: CHOICES.persist[steps.persist],
        exit: CHOICES.exit[steps.exit],
      }),
    ],
    [steps],
  );

  return (
    <div className={styles.field}>
      <button
        type="button"
        aria-label="Next value"
        onClick={() => setIndex((index + 1) % VALUES.length)}
      >
        <TextMorph plugins={plugins} className={styles.stage}>
          {VALUES[index]!}
        </TextMorph>
      </button>
      <div className={styles.controls}>
        {PHASES.map((phase) => (
          <button
            type="button"
            key={phase}
            className={styles.splitItem}
            onClick={() =>
              setSteps({
                ...steps,
                [phase]: (steps[phase] + 1) % CHOICES[phase].length,
              })
            }
          >
            <span className={styles.caption}>{phase}</span>
            <span className={styles.tableValue}>
              {CHOICES[phase][steps[phase]]!.name}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
};
