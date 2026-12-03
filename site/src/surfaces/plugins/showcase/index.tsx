import React from "react";

import { Timeline } from "./clock";
import { EXAMPLES, type Example } from "./examples";
import styles from "./styles.module.scss";

// The frame always lays out at this size and is only ever scaled: resizing it mid-morph would leave torph's pinned pixels behind.
const DESIGN = 800; // px, matches .lift in the stylesheet

/** Plays only on screen. */
const useVisible = (ref: React.RefObject<HTMLElement | null>) => {
  const [visible, setVisible] = React.useState(false);
  React.useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const observer = new IntersectionObserver(([entry]) =>
      setVisible(entry!.isIntersecting),
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [ref]);
  return visible;
};

const Tile = ({ example }: { example: Example }) => {
  const ref = React.useRef<HTMLDivElement>(null);
  const visible = useVisible(ref);

  React.useEffect(() => {
    const tile = ref.current;
    if (!tile) return;
    const observer = new ResizeObserver(([entry]) =>
      tile.style.setProperty("--fit", `${entry!.contentRect.width / DESIGN}`),
    );
    observer.observe(tile);
    return () => observer.disconnect();
  }, []);
  const { Demo } = example;
  return (
    <div ref={ref} className={styles.tile}>
      <div className={styles.lift} role="img" aria-label={example.title}>
        <Timeline
          className={styles.frame}
          beats={example.beats}
          playing={visible}
        >
          <Demo />
        </Timeline>
      </div>
      <span className={styles.chips}>
        {example.plugins.map((name) => (
          <a key={name} href={`#${name}`} className={styles.chip}>
            {name}
          </a>
        ))}
      </span>
    </div>
  );
};

export const Showcase = () => (
  <section className={styles.showcase} aria-label="Examples">
    <div className={styles.grid}>
      {EXAMPLES.map((example) => (
        <Tile key={example.id} example={example} />
      ))}
    </div>
  </section>
);
