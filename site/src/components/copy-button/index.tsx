import { useState } from "react";
import { useWebHaptics } from "web-haptics/react";
import styles from "./styles.module.scss";
import { TextMorph } from "torph/react";

export const CopyButton = ({ code }: { code: string }) => {
  const [isCopied, setIsCopied] = useState(false);
  const { trigger } = useWebHaptics();
  return (
    <button
      type="button"
      className={styles.copy}
      onClick={() => {
        if (code) {
          setIsCopied(true);
          navigator.clipboard.writeText(code.toString());
          trigger("success");
          setTimeout(() => {
            setIsCopied(false);
          }, 2000);
        }
      }}
    >
      <TextMorph>{isCopied ? `Copied` : `Copy`}</TextMorph>
    </button>
  );
};
