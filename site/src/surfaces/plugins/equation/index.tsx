import { equation } from "torph/plugins/equation";
import { Compare } from "../compare";

const GLIDE = [equation()];
const ARC = [equation({ variant: "arc" })];
const BALANCE = [equation({ variant: "balance" })];
const SIMPLIFY = [equation({ variant: "simplify" })];

export const EquationDemo = () => (
  <>
    <Compare
      values={["a + b = c", "a = c − b", "b = c − a"]}
      plugins={GLIDE}
      note="equation()"
    />
    <Compare
      values={["y = mx + b", "y − b = mx", "(y − b)/m = x"]}
      plugins={ARC}
      note='equation({ variant: "arc" })'
    />
    <Compare
      values={["2x + 4 = 10", "2x = 10 − 4", "2x = 6", "x = 6/2", "x = 3"]}
      plugins={BALANCE}
      note='equation({ variant: "balance" })'
    />
    <Compare
      values={["(x² − 9)/(x − 3) = 8", "x + 3 = 8", "x = 8 − 3", "x = 5"]}
      plugins={SIMPLIFY}
      note='equation({ variant: "simplify" })'
    />
  </>
);
