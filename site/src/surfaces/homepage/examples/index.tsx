import styles from "./styles.module.scss";

// Not the `@/surfaces/demos` barrel: that ships every demo, and `numora`, to the homepage.
import { ExampleAction } from "@/surfaces/demos/action";
import { ExampleCopy } from "@/surfaces/demos/copy";
import { ExampleNumber } from "@/surfaces/demos/number";
import { ExampleRewrite } from "@/surfaces/demos/rewrite";

const EXAMPLES = [ExampleAction, ExampleCopy, ExampleRewrite, ExampleNumber];

// A corner of its own, so he sits on the demo he came to look at rather than over it.
const ExampleCard = ({ children }: { children: React.ReactNode }) => {
  return <div className={styles.example}>{children}</div>;
};

export const Examples = () => {
  return (
    <div className={styles.examples}>
      {EXAMPLES.map((Example, i) => (
        <ExampleCard key={i}>
          <Example />
        </ExampleCard>
      ))}
    </div>
  );
};
