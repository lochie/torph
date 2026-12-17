import React from "react";
import { createSharedText } from "torph/shared";
import styles from "./inline.module.scss";

export const SharedText = () => {
  const [shared] = React.useState(() => createSharedText());
  const [open, setOpen] = React.useState(false);
  const title = React.useRef<HTMLSpanElement>(null);

  React.useLayoutEffect(() => () => shared.destroy(), [shared]);
  React.useLayoutEffect(() => {
    void shared.play("album", title.current);
  }, [open, shared]);

  return (
    <button
      type="button"
      className={styles.field}
      aria-expanded={open}
      aria-label={open ? "Back to player" : "Open Blue Hour"}
      onClick={() => {
        shared.capture("album", title.current);
        setOpen(!open);
      }}
    >
      {open ? (
        <span ref={title} className={`${styles.stage} ${styles.stageLarge}`}>
          Blue Hour
        </span>
      ) : (
        <span className={styles.caption}>Now playing</span>
      )}
      {open ? (
        <span className={styles.caption}>Back to player</span>
      ) : (
        <span className={styles.chip}>
          <span ref={title}>Blue Hour</span>
        </span>
      )}
    </button>
  );
};
