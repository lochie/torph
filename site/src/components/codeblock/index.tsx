import { CopyButton } from "../copy-button";

import styles from "./styles.module.scss";

export const CodeBlock = ({
  code,
  children,
}: {
  code: string;
  children?: React.ReactNode;
}) => {
  return (
    <div className={styles.container}>
      <div className={styles.copy}>
        <CopyButton code={code} />
      </div>
      <pre>{children ?? code}</pre>
    </div>
  );
};
