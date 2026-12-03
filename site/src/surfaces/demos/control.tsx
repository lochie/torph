import styles from "./inline.module.scss";

import React from "react";
import { TextMorph } from "torph/react";

import { Button } from "@/components/button";
import { useCycle } from "./use-cycle";

export const INTERRUPT = ["1,024", "1,318", "1,207", "1,455", "1,390"];

export const Interrupt = () => {
  const [fast, setFast] = React.useState(true);
  const [tally, setTally] = React.useState({ completed: 0, cancelled: 0 });
  const index = useCycle(INTERRUPT.length, fast ? 220 : 1000);

  return (
    <>
      <TextMorph
        className={`${styles.stage} ${styles.stageLarge} ${styles.tabular}`}
        // Functional: a handler captured at attach time reads a stale tally.
        onAnimationComplete={() =>
          setTally((t) => ({ ...t, completed: t.completed + 1 }))
        }
        onAnimationCancel={() =>
          setTally((t) => ({ ...t, cancelled: t.cancelled + 1 }))
        }
      >
        {INTERRUPT[index]!}
      </TextMorph>

      <div className={styles.counters}>
        <div className={styles.counter}>
          <TextMorph className={`${styles.stage} ${styles.stageSmall}`}>
            {tally.completed}
          </TextMorph>
          <span className={styles.caption}>completed</span>
        </div>

        <div className={styles.counter}>
          <TextMorph className={`${styles.stage} ${styles.stageSmall}`}>
            {tally.cancelled}
          </TextMorph>
          <span className={styles.caption}>cancelled</span>
        </div>
      </div>

      <div className={styles.controls}>
        <Button type="button" onClick={() => setFast((f) => !f)}>
          {fast ? "220ms interval" : "1000ms interval"}
        </Button>
      </div>
    </>
  );
};

export const DISABLED = ["12,480", "13,905", "9,847", "10,006"];

export const Disabled = () => {
  const [disabled, setDisabled] = React.useState(false);
  const index = useCycle(DISABLED.length, 1600);

  return (
    <>
      <TextMorph
        className={`${styles.stage} ${styles.stageLarge} ${styles.tabular}`}
        disabled={disabled}
      >
        {DISABLED[index]!}
      </TextMorph>

      <div className={styles.controls}>
        <Button
          type="button"
          aria-pressed={disabled}
          onClick={() => setDisabled((d) => !d)}
        >
          {disabled ? "Animation off" : "Animation on"}
        </Button>
      </div>
    </>
  );
};

export const EMPTYING = ["$420", "$42", "$4", "$", "", "$", "$4", "$42"];

export const Emptying = () => {
  const index = useCycle(EMPTYING.length, 700);

  return (
    <TextMorph className={`${styles.stage} ${styles.stageLarge}`}>
      {EMPTYING[index]!}
    </TextMorph>
  );
};

// Both passes at once: two words survive, one splits to characters, one leaves.

