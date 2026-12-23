import { peel } from "torph/plugins/peel";
import { Compare } from "../compare";

const PLUGINS = [peel()];
const VALUES = ["STICK", "LABEL", "PEEL", "FEEL", "FREE", ""];

const GOLD = [peel({ back: "#ffcf42" })];

export const PeelDemo = () => (
  <>
    <Compare values={VALUES} plugins={PLUGINS} note="peel()" />
    <Compare values={VALUES} plugins={GOLD} note='peel({ back: "#ffcf42" })' />
  </>
);
