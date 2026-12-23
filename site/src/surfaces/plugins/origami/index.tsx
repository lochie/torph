import { origami } from "torph/plugins/origami";
import { Compare } from "../compare";

const PLUGINS = [origami()];
const VALUES = ["PAPER", "CLOUD", "CRANE", "SWAN", "FOLD", "123", "456"];

export const OrigamiDemo = () => <Compare values={VALUES} plugins={PLUGINS} />;
