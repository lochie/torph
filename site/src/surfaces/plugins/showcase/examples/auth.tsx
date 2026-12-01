import React from "react";
import { classic } from "torph";
import { slot } from "torph/plugins/slot";
import { TextMorph } from "torph/react";
import { useBeats, useClock } from "../clock";
import styles from "../styles.module.scss";
import type { Example } from "./type";

const DIGIT = [slot(), ...classic()];
const CODES = ["482913", "075264", "731058"];
const CYCLE = 3.5; // beats a code lasts
const STAGGER = 70; // ms between one cell turning and the next

/** One cell, handed its new digit `delay` ms after the code changes. */
const Cell = ({
  digit,
  delay,
  duration,
  gap,
}: {
  digit: string;
  delay: number;
  duration: number;
  gap: boolean;
}) => {
  const [shown, setShown] = React.useState(digit);
  React.useEffect(() => {
    const timer = setTimeout(() => setShown(digit), delay);
    return () => clearTimeout(timer);
  }, [digit, delay]);
  return (
    <span className={styles.cell} data-gap={gap || undefined}>
      <TextMorph plugins={DIGIT} duration={duration}>
        {shown}
      </TextMorph>
    </span>
  );
};

const Demo = () => {
  const { beat } = useClock();
  const round = Math.floor(beat / CYCLE);
  const through = (beat - round * CYCLE) / CYCLE;
  const code = CODES[round % CODES.length]!;
  const duration = useBeats(0.9);
  return (
    <div className={styles.otpCard}>
      <div className={styles.otpHead}>
        <span>Your sign-in code</span>
        <svg viewBox="0 0 36 36" className={styles.timeout} aria-hidden>
          <circle cx="18" cy="18" r="15" />
          <circle
            cx="18"
            cy="18"
            r="15"
            style={{ "--left": 1 - through } as React.CSSProperties}
          />
        </svg>
      </div>
      <div className={styles.cells}>
        {[...code].map((digit, i) => (
          <Cell
            key={i}
            digit={digit}
            delay={i * STAGGER}
            duration={duration}
            gap={i === 3}
          />
        ))}
      </div>
    </div>
  );
};

export const auth: Example = {
  id: "auth",
  title: "Sign-in code",
  plugins: ["slot"],
  bg: "#00b38f",
  beats: 10.5,
  Demo,
  code: `import { useEffect, useState } from "react";
import { classic } from "torph";
import { slot } from "torph/plugins/slot";
import { TextMorph } from "torph/react";

const DIGIT = [slot(), ...classic()];

// Each cell takes its new digit a little after the one before it.
function Cell({ digit, delay }) {
  const [shown, setShown] = useState(digit);
  useEffect(() => {
    const timer = setTimeout(() => setShown(digit), delay);
    return () => clearTimeout(timer);
  }, [digit, delay]);
  return <TextMorph plugins={DIGIT}>{shown}</TextMorph>;
}

export function SignInCode({ code }) {
  return (
    <div className="otp">
      {[...code].map((digit, i) => (
        <span key={i} className="cell">
          <Cell digit={digit} delay={i * 70} />
        </span>
      ))}
    </div>
  );
}`,
};
