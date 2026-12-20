import React from "react";
import { DEFAULT_TEXT_MORPH_OPTIONS } from "torph";
import { createRichText } from "torph/rich-text";
import styles from "./styles.module.scss";

const WORDS = ["I", "never", "said", "she", "stole", "my", "bike"];
const MEANINGS = [
  "Someone else said it.",
  "I’ve never made that claim.",
  "I might have hinted at it.",
  "Someone else took it.",
  "Maybe she just borrowed it.",
  "It belonged to someone else.",
  "She took something else.",
];

function place(text: HTMLElement, marker: HTMLElement, move = false) {
  const word = text.querySelector("strong")?.parentElement;
  if (!word) return;
  const x = word.offsetLeft;
  const y = word.offsetTop + word.offsetHeight - 2;
  const width = word.offsetWidth;
  const previous =
    move && marker.style.transform ? marker.getBoundingClientRect() : null;
  const parent = previous && text.getBoundingClientRect();
  for (const animation of marker.getAnimations()) animation.cancel();
  marker.style.width = width + "px";
  marker.style.transform = `translate(${x}px, ${y}px)`;
  if (
    !previous ||
    !parent ||
    !width ||
    !text.getAnimations({ subtree: true }).length
  )
    return;
  const left = previous.left - parent.left,
    top = previous.top - parent.top;
  const lift = Math.min(9, Math.abs(x - left) * 0.14);
  const ratio = previous.width / width;
  marker.animate(
    [
      { transform: `translate(${left}px, ${top}px) scaleX(${ratio})` },
      {
        transform: `translate(${(x + left) / 2}px, ${(y + top) / 2 + lift}px) scaleX(${(1 + ratio) / 2})`,
      },
      { transform: marker.style.transform + " scaleX(1)" },
    ],
    {
      duration: DEFAULT_TEXT_MORPH_OPTIONS.duration,
      easing: DEFAULT_TEXT_MORPH_OPTIONS.ease,
    },
  );
}

export const Emphasis = () => {
  const [index, setIndex] = React.useState(2);
  const line = React.useRef<HTMLSpanElement>(null);
  const bar = React.useRef<HTMLSpanElement>(null);
  const rich = React.useRef<ReturnType<typeof createRichText> | null>(null);

  React.useLayoutEffect(() => {
    const text = line.current!;
    const marker = bar.current!;
    const instance = createRichText(text, { motion: "arc" });
    rich.current = instance;
    const observer = new ResizeObserver(() => place(text, marker));
    observer.observe(text);
    const refresh = () => place(text, marker);
    document.fonts.addEventListener("loadingdone", refresh);
    return () => {
      document.fonts.removeEventListener("loadingdone", refresh);
      observer.disconnect();
      instance.destroy();
    };
  }, []);

  React.useLayoutEffect(() => {
    rich.current!.update([
      ...WORDS.map((text, i) => ({
        key: text,
        text,
        tag: i === index ? ("strong" as const) : ("span" as const),
      })),
      { key: "period", text: ".", spaceBefore: false },
    ]);
    place(line.current!, bar.current!, true);
  }, [index]);

  const last = WORDS.length - 1;
  return (
    <div className={styles.emphasis}>
      <div
        className={styles.control}
        role="slider"
        tabIndex={0}
        aria-label="Emphasised word"
        aria-valuemin={1}
        aria-valuemax={WORDS.length}
        aria-valuenow={index + 1}
        aria-valuetext={WORDS[index] + ". " + MEANINGS[index]}
        onKeyDown={(event) => {
          const keys: Record<string, number> = {
            ArrowLeft: index - 1,
            ArrowRight: index + 1,
            ArrowUp: index + 1,
            ArrowDown: index - 1,
            Home: 0,
            End: last,
            " ": (index + 1) % WORDS.length,
          };
          const next = keys[event.key];
          if (next === undefined) return;
          event.preventDefault();
          setIndex(Math.max(0, Math.min(last, next)));
        }}
        onClick={(event) => {
          const words = Array.from(line.current!.children);
          const next = words.findIndex((word) =>
            word.contains(event.target as Node),
          );
          if (next >= 0) setIndex(next);
        }}
      >
        <span className={styles.line} ref={line} />
        <span aria-hidden="true" ref={bar} className={styles.bar} />
      </div>
      <span className={styles.meaning}>{MEANINGS[index]}</span>
    </div>
  );
};
