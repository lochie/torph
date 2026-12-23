import { ash } from "torph/plugins/ash";
import { Compare } from "../compare";

const PLUGINS = [ash()];
const VALUES = ["COLD", "GOLD", "GLOW", "ASH", "DUST", "21", "22", "23"];

export const AshDemo = () => <Compare values={VALUES} plugins={PLUGINS} />;
