import { glyphMorph } from "torph/plugins/glyph-morph";
import { Compare } from "../compare";

const MORPH = [glyphMorph()];
const LIQUID = [glyphMorph({ variant: "liquid" })];
const INK = [glyphMorph({ variant: "ink" })];

export const GlyphMorphDemo = () => (
  <>
    <Compare
      values={["FORM", "TYPE", "TAPE", "A", "B", "BOLD"]}
      plugins={MORPH}
      note="glyphMorph()"
    />
    <Compare
      values={["FLOW", "TIDE", "WIDE", "8", "0", "GLOW"]}
      plugins={LIQUID}
      note="glyphMorph() · Liquid"
    />
    <Compare
      values={["PINK", "COLD", "GOLD", "G", "S", "SINK"]}
      plugins={INK}
      note="glyphMorph() · Ink"
    />
  </>
);
