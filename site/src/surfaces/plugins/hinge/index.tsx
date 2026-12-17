import { hinge } from "torph/plugins/hinge";
import { Compare } from "../compare";

const SMOOTH = [hinge()];
const MECHANICAL = [hinge({ variant: "mechanical" })];
const VALUES = ["LONDON", "LISBON", "BERLIN", "MADRID"];

export const HingeDemo = () => (
  <>
    <Compare values={VALUES} plugins={SMOOTH} mono note="hinge()" />
    <Compare
      values={VALUES}
      plugins={MECHANICAL}
      mono
      note='hinge({ variant: "mechanical" })'
    />
  </>
);
