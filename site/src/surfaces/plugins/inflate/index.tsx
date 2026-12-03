import { inflate } from "torph/plugins/inflate";
import { Compare } from "../compare";

const PLUGINS = [inflate()];
const VALUES = ["Party time", "Pop!", "Let's go"];

export const InflateDemo = () => <Compare values={VALUES} plugins={PLUGINS} />;
