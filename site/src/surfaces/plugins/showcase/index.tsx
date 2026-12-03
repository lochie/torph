import React from "react";

import { Timeline } from "./clock";
import { EXAMPLES, type Example } from "./examples";
import styles from "./styles.module.scss";

// The size a demo is designed at; its parts are sized in units of the frame, so it draws at any size.
const DESIGN = 800; // px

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

// The part of the frame a demo actually fills, so a frame elsewhere can crop the margin a tile keeps.
const CONTENT = 660; // px

/** One of the tiles' demos on its own, fitted to whatever box holds it: for the examples page. */
export const ShowcaseFrame = ({ id }: { id: Example["id"] }) => {
  const ref = React.useRef<HTMLDivElement>(null);
  const visible = useVisible(ref);
  React.useEffect(() => {
    const host = ref.current;
    if (!host) return;
    const observer = new ResizeObserver(() =>
      host.style.setProperty(
        "--frame",
        `${(Math.min(host.offsetWidth, host.offsetHeight) / CONTENT) * DESIGN}px`,
      ),
    );
    observer.observe(host);
    return () => observer.disconnect();
  }, []);
  const example = EXAMPLES.find((e) => e.id === id)!;
  const { Demo } = example;
  return (
    <div ref={ref} className={styles.frameHost}>
      <div className={styles.lift} role="img" aria-label={example.title}>
        <Timeline
          className={styles.frame}
          beats={example.beats}
          playing={visible}
        >
          <Demo />
        </Timeline>
      </div>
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
