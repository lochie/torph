import React from "react";
import { mask } from "torph/plugins/mask";
import { Compare, Rows } from "../compare";
import styles from "../styles.module.scss";

const DEFAULT = [mask()];
const LINES = [mask({ cascade: "line" })];
const LETTERS = [mask({ letters: true })];
const AUTO = [mask({ from: "auto" })];
const SIDEWAYS = [mask({ from: "right" })];
const BOUNCE = [mask({ bounce: true })];

// A word or two changes at a time, so the ones that stay hold still while the others rise.
const HERO = [
  "The wallet for\neveryday money",
  "The wallet for\neveryday savings",
  "The account for\nyour savings",
  "The account for\nyour whole family",
];
const HEADLINE = [
  "Design it.\nBuild it.\nShip it.",
  "Plan it.\nMake it.\nLaunch it.",
];
// Forward through the steps, then back one: up rises, back drops.
const STEPS = [
  "Step 1 of 4 · Cart",
  "Step 2 of 4 · Details",
  "Step 3 of 4 · Payment",
  "Step 2 of 4 · Details",
];

const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"];
const STEP = 48; // px of drag per day
// Outside React: the plugin reads it during a morph, after the drag has set it.
const heading: { current: "left" | "right" } = { current: "right" };
const DRAG = [mask({ from: () => heading.current })];

/** Drag sideways: the new day is pulled in from the side the drag comes from, as in a carousel. */
const DragDemo = () => {
  const [index, setIndex] = React.useState(0);
  const drag = React.useRef<{ x: number } | null>(null);

  const step = (by: 1 | -1) => {
    heading.current = by > 0 ? "right" : "left";
    setIndex((i) => (i + by + DAYS.length) % DAYS.length);
  };

  return (
    <div
      className={styles.stage}
      data-drag=""
      tabIndex={0}
      role="slider"
      aria-label="Day"
      aria-valuetext={DAYS[index]}
      aria-valuenow={index}
      aria-valuemin={0}
      aria-valuemax={DAYS.length - 1}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        drag.current = { x: e.clientX };
      }}
      onPointerMove={(e) => {
        if (!drag.current) return;
        const dx = e.clientX - drag.current.x;
        if (Math.abs(dx) < STEP) return;
        drag.current.x += Math.sign(dx) * STEP;
        step(dx < 0 ? 1 : -1);
      }}
      onPointerUp={() => (drag.current = null)}
      onPointerCancel={() => (drag.current = null)}
      onKeyDown={(e) => {
        if (e.key === "ArrowRight") step(1);
        else if (e.key === "ArrowLeft") step(-1);
        else return;
        e.preventDefault();
      }}
    >
      <Rows value={DAYS[index]!} plugins={DRAG} duration={500} />
      <span className={styles.note}>
        mask({"{"} from: () =&gt; heading.current {"}"})
      </span>
      <span className={styles.dragHint} aria-hidden>
        ← drag →
      </span>
    </div>
  );
};

export const MaskDemo = () => (
  <>
    <Compare values={HERO} plugins={DEFAULT} duration={700} note="mask()" />
    <Compare
      values={HEADLINE}
      plugins={LINES}
      duration={700}
      note='mask({ cascade: "line" })'
    />
    <Compare
      values={["SIGN IN", "SIGN UP", "LOG IN"]}
      plugins={LETTERS}
      duration={700}
      note="mask({ letters: true })"
    />
    <Compare
      values={STEPS}
      plugins={AUTO}
      duration={700}
      note='mask({ from: "auto" })'
    />
    <Compare
      values={["Monday", "Tuesday", "Wednesday"]}
      plugins={SIDEWAYS}
      duration={700}
      note='mask({ from: "right" })'
    />
    <DragDemo />
    <Compare
      values={["Hello", "Bonjour", "Hola", "Ciao"]}
      plugins={BOUNCE}
      duration={700}
      note="mask({ bounce: true })"
    />
  </>
);
