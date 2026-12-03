import React from "react";

import styles from "./styles.module.scss";

export const Accordion = ({ children }: { children: React.ReactNode }) => (
  <div className={styles.accordion}>{children}</div>
);

export const Item = ({
  title,
  children,
}: {
  title: React.ReactNode;
  children: React.ReactNode;
}) => {
  const [open, setOpen] = React.useState(false);
  const id = React.useId();
  return (
    <div className={styles.item} data-open={open || undefined}>
      <h3 className={styles.itemHead}>
        <button
          type="button"
          className={styles.itemButton}
          aria-expanded={open}
          aria-controls={id}
          onClick={() => setOpen((was) => !was)}
        >
          <span>{title}</span>
          <span className={styles.plus} aria-hidden>
            <span />
            <span />
          </span>
        </button>
      </h3>
      <div id={id} className={styles.answer} inert={!open}>
        <div className={styles.answerClip}>
          <div className={styles.answerBody}>{children}</div>
        </div>
      </div>
    </div>
  );
};
