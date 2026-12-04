import { useLayoutEffect, useState } from "react";
import { TextMorph } from "torph/react";

import { CopyButton } from "../copy-button";
import { highlight, tokenize } from "./highlight";

import styles from "./styles.module.scss";

const PLUGINS = [highlight()];

const Tokens = ({ code }: { code: string }) =>
  tokenize(code).map(({ string, kind }, i) =>
    kind ? (
      <span key={i} data-kind={kind}>
        {string}
      </span>
    ) : (
      string
    ),
  );

const Morph = ({ code }: { code: string }) => {
  const [mounted, setMounted] = useState(false);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- in a layout effect so TextMorph mounts before paint; it boxes its text only once mounted
  useLayoutEffect(() => setMounted(true), []);
  return mounted ? (
    <TextMorph plugins={PLUGINS}>{code}</TextMorph>
  ) : (
    <Tokens code={code} />
  );
};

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
          (plain ? (
            morph ? (
              <TextMorph>{code}</TextMorph>
            ) : (
              code
            )
          ) : morph ? (
            <Morph code={code} />
          ) : (
            <Tokens code={code} />
          ))}
      </pre>
    </div>
  );
};
