import { gravity } from "torph/plugins/gravity";
import { Compare } from "../compare";

const PLUGINS = [gravity()];
const VALUES = ["DROP", "BOUNCE", "FALL", "12345", "67890"];

export const GravityDemo = () => <Compare values={VALUES} plugins={PLUGINS} />;
