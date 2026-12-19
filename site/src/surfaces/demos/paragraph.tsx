import React from "react";
import { createReflow } from "torph/reflow";
import { ResizeFrame } from "@/components/resize-frame";
import card from "./card.module.scss";
import styles from "./inline.module.scss";

const MODES = ["fade", "arc", "cascade", "orbit"] as const;
const MIN = 116;
const MAX = 208;

export const Paragraph = () => {
  const [width, setWidth] = React.useState(MAX);
  const [index, setIndex] = React.useState(0);
  const text = React.useRef<HTMLParagraphElement>(null);
  const motion = MODES[index]!;

  React.useLayoutEffect(() => {
    const reflow = createReflow(text.current!, { motion });
    return () => reflow.destroy();
  }, [motion]);

  return (
    <div
      className={card.resize}
      style={{ flexDirection: "column", gap: "1rem" }}
    >
      <ResizeFrame
        className={card.frame}
        label="Paragraph width"
        valueMin={MIN}
        valueMax={MAX}
        valueNow={width}
        getWidth={() => width}
        onResize={(next) =>
          setWidth(Math.round(Math.min(MAX, Math.max(MIN, next))))
        }
        cellStyle={{ width }}
      >
        <p className={card.text} ref={text}>
          Drag the <strong>handle</strong> to see where the <em>words</em> land
          on the next line.
        </p>
      </ResizeFrame>
      <div className={styles.controls}>
        <button
          type="button"
          className={styles.chip}
          onClick={() => setWidth(width > (MIN + MAX) / 2 ? MIN : MAX)}
        >
          Resize
        </button>
        <button
          type="button"
          className={styles.chip}
          aria-label={"Change motion, " + motion}
          onClick={() => setIndex((index + 1) % MODES.length)}
        >
          {motion} ↻
        </button>
      </div>
    </div>
  );
};
