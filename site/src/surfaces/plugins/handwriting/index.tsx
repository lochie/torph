import { handwriting } from "torph/plugins/handwriting";
import strokes from "../../../../public/fonts/handwriting/strokes.json";
import { Compare } from "../compare";

const PEN = [handwriting({ strokes })];
const BRUSH = [handwriting({ strokes, variant: "brush" })];
const PENCIL = [handwriting({ strokes, variant: "pencil" })];

export const HandwritingDemo = () => (
  <>
    <Compare values={["Hello!", ""]} plugins={PEN} note="handwriting() · Pen" />
    <Compare
      values={["Love", "Lovely", "Love!"]}
      plugins={BRUSH}
      note="handwriting() · Brush"
    />
    <Compare
      values={["Sketch", "Draw", "Draft"]}
      plugins={PENCIL}
      note="handwriting() · Pencil"
    />
  </>
);
