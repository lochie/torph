import React from "react";
import { diffSegments, segmentText } from "torph";
import styles from "./styles.module.scss";

function measure(size: number) {
  const words = Array.from({ length: size }, (_, i) => "word" + i);
  const from = segmentText(words.join(" "), "en");
  const expected = from.filter((part) => part.string.trim()).reverse();
  const to = words.reverse().join(" ");
  const times = [];
  let pass = true;
  for (let i = 0; i < 10; i++) {
    const start = performance.now();
    const { segments } = diffSegments(from, to, "en");
    const elapsed = performance.now() - start;
    if (i > 0) times.push(elapsed);
    const actual = segments.filter((part) => part.string.trim());
    pass &&=
      actual.length === size &&
      actual.every(
        (part, j) =>
          part.id === expected[j]?.id && part.string === expected[j]?.string,
      );
  }
  return { size, pass, median: times.sort((a, b) => a - b)[4]! };
}

export const WordMatching = () => {
  const [result, setResult] = React.useState<ReturnType<typeof measure>>();
  return (
    <div className={styles.detail}>
      <header className={styles.detailHeader}>
        <h2 className={styles.detailTitle}>Word matching</h2>
      </header>
      <p className={styles.detailDescription}>
        Reverse a list of words and check that each word keeps its ID. Time just
        the diff, taking the median of nine runs after one warm-up. Rendering is
        excluded.
      </p>
      <div className={styles.stageBar}>
        {[100, 400, 1000].map((size) => (
          <button
            type="button"
            className={styles.btn}
            key={size}
            onClick={() => setResult(measure(size))}
          >
            {size} words
          </button>
        ))}
      </div>
      <div className={styles.checks} aria-live="polite">
        {result && (
          <div className={styles.checkRow}>
            <span className={result.pass ? styles.pass : styles.fail}>
              {result.pass ? "PASS" : "FAIL"}
            </span>
            <span className={styles.checkName}>DIFF</span>
            <span className={styles.checkDetail}>
              {result.size} words in {result.median.toFixed(2)} ms
            </span>
          </div>
        )}
      </div>
    </div>
  );
};
