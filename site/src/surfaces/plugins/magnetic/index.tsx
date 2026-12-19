import { magnetic } from "torph/plugins/magnetic";
import { Compare } from "../compare";

const ATTRACT = [magnetic()];
const REPEL = [magnetic({ mode: "repel" })];
const VALUES = ["Move across me", "From edge to edge", "Follow the letters"];

export const MagneticDemo = () => (
  <>
    <Compare values={VALUES} plugins={ATTRACT} note="magnetic()" />
    <Compare
      values={VALUES}
      plugins={REPEL}
      note='magnetic({ mode: "repel" })'
    />
  </>
);
