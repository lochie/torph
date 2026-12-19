import { flock } from "torph/plugins/flock";
import { Compare } from "../compare";

const PLUGINS = [flock()];
const VALUES = ["A gentleman", "Elegant man", "Dormitory", "Dirty room"];

export const FlockDemo = () => <Compare values={VALUES} plugins={PLUGINS} />;
