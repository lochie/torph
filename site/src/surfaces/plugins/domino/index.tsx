import { domino } from "torph/plugins/domino";
import { Compare } from "../compare";

const PLUGINS = [domino()];
const VALUES = ["Domino", "Cascade", "Wii", "iWi"];

export const DominoDemo = () => <Compare values={VALUES} plugins={PLUGINS} />;
