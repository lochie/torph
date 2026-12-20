import React from "react";
import { createEquation } from "torph/equation";
import styles from "./styles.module.scss";

const STEPS = [
  String.raw`\frac{x^2-9}{x-3}=8`,
  String.raw`\frac{(x+3)(x-3)}{x-3}=8`,
  String.raw`\frac{(x+3)\cancel{(x-3)}}{\cancel{x-3}}=8`,
  "x+3=8",
  "x=8-3",
  "x=5",
];

export const EquationSteps = () => {
  const formula = React.useRef<HTMLSpanElement>(null);
  const player = React.useRef<ReturnType<typeof createEquation> | null>(null);

  React.useLayoutEffect(() => {
    const equation = createEquation({
      element: formula.current!,
      format: "latex",
      steps: STEPS,
      variant: "arc",
    });
    player.current = equation;
    return () => {
      player.current = null;
      equation.destroy();
    };
  }, []);

  return (
    <button
      id="equation"
      type="button"
      className={styles.step}
      aria-label="Next equation step"
      onClick={() => {
        const equation = player.current;
        if (equation) equation.go((equation.index + 1) % STEPS.length);
      }}
    >
      <span ref={formula} aria-live="polite" />
    </button>
  );
};
