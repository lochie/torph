import { TextMorph } from "torph/react";

import { CopyButton } from "../copy-button";
import { highlight, tokenize } from "./highlight";

import styles from "./styles.module.scss";

const PLUGINS = [highlight()];

export const CodeBlock = ({
  code,
  lang,
  morph,
  children,
}: {
  code: string;
  /** `bash` or `text` stays plain. */
  lang?: string;
  /** Morphs between values of `code`, still highlighted. */
  morph?: boolean;
  children?: React.ReactNode;
}) => {
  const plain = lang === "bash" || lang === "text";
  return (
    <div className={styles.container}>
      <div className={styles.copy}>
        <CopyButton code={code} />
      </div>
      <pre>
        {children ??
          (morph ? (
            <TextMorph plugins={plain ? undefined : PLUGINS}>{code}</TextMorph>
          ) : plain ? (
            code
          ) : (
            tokenize(code).map(({ string, kind }, i) =>
              kind ? (
                <span key={i} data-kind={kind}>
                  {string}
                </span>
              ) : (
                string
              ),
            )
          ))}
      </pre>
    </div>
  );
};
