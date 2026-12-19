import { weave } from "torph/plugins/weave";
import { Compare } from "../compare";

const PLUGINS = [weave()];
const VALUES = ["The eyes", "They see", "Listen", "Silent"];

export const WeaveDemo = () => <Compare values={VALUES} plugins={PLUGINS} />;
