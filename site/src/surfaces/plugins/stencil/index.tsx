import { stencil } from "torph/plugins/stencil";
import { Compare } from "../compare";

const PLUGINS = [stencil()];
const VALUES = ["FRESH", "PAINT", "SPRAY", "PRINT", "POINT"];

export const StencilDemo = () => <Compare values={VALUES} plugins={PLUGINS} />;
