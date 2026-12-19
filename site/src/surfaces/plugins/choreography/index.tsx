import { choreography } from "torph/plugins/choreography";
import { dissolve } from "torph/plugins/dissolve";
import { squash } from "torph/plugins/squash";
import { wave } from "torph/plugins/wave";
import { Compare } from "../compare";

const PLUGINS = [
  choreography({ enter: wave(), persist: squash(), exit: dissolve() }),
];
const VALUES = ["Dream", "Made", "Remake", "Maker"];

export const ChoreographyDemo = () => (
  <Compare values={VALUES} plugins={PLUGINS} />
);
