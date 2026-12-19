import React from "react";
import { flushSync } from "react-dom";
import { scale, type TorphPlugin } from "torph";
import { blur } from "torph/plugins/blur";
import { odometer } from "torph/plugins/odometer";
import { createSharedText } from "torph/shared";
import styles from "./shared-plugins.module.scss";

// blur() only affects the suffix. Briefly soften the six letters in flight too.
const focus: TorphPlugin = {
  name: "focus",
  decorate: {
    text: {
      persist: (box, { duration, ease }) => [
        box.animate(
          [
            { filter: "blur(0)" },
            { filter: "blur(4px)", offset: 0.22, easing: ease },
            { filter: "blur(0)" },
          ],
          { duration },
        ),
      ],
    },
  },
};

export const SharedPlugins = () => {
  const [shared] = React.useState(() =>
    createSharedText({
      plugins: [
        odometer(),
        blur({ amount: "0.32em", stagger: 0 }),
        scale(),
        focus,
      ],
    }),
  );
  const [following, setFollowing] = React.useState(false);

  React.useLayoutEffect(() => () => shared.destroy(), [shared]);

  return (
    <button
      type="button"
      className={styles.toggle}
      aria-label="Follow"
      aria-pressed={following}
      onClick={(event) => {
        void shared.transition(event.currentTarget, () => {
          flushSync(() => setFollowing(!following));
        });
      }}
    >
      <svg
        className={styles.mark}
        aria-hidden="true"
        viewBox="0 0 32 32"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path
          className={styles.rays}
          d="M-5 16h-5M-1 4l-4-3M11-4l-1-5M23-4l2-4M-1 28l-4 3M11 36l-1 5M23 36l2 4"
        />
        <circle
          className={styles.disc}
          cx="16"
          cy="16"
          r="15"
          stroke="none"
          fill="currentColor"
        />
        <path className={styles.plus} d="M8 16h16M16 8v16" />
        <path
          className={styles.check}
          pathLength="1"
          d="m9 16 5 5 9-10"
          stroke="#131313"
        />
      </svg>
      {following ? (
        <span className={styles.confirmation}>
          <span data-shared-id="action">Following</span>
          <span className={styles.total}>
            <span data-shared-id="count">1,000</span>
            <span className={styles.caption}>followers</span>
          </span>
        </span>
      ) : (
        <span className={styles.prompt}>
          <span data-shared-id="action">Follow</span>
          <span className={styles.count}>
            <span data-shared-id="count">999</span>
          </span>
        </span>
      )}
    </button>
  );
};
