import { TextMorph } from "torph/react";
import styles from "./styles.module.scss";
// Direct, not through the barrel: the header pulls this in on every page.
import { wrap } from "@/surfaces/demos/wrap";
import { mask } from "torph/plugins/mask";

export const SpeechBubble = ({
  message,
  tail = "right",
}: {
  message: string;
  tail?: "left" | "right";
}) => {
  return (
    <div className={styles.container} data-tail={tail}>
      <TextMorph plugins={[mask({ stagger: 700 })]} willChange>
        {wrap(message, 24)}
      </TextMorph>
    </div>
  );
};
