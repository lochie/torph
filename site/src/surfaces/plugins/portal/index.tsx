import { through, wrap, fold } from "torph/plugins/portal";
import { Compare } from "../compare";

const THROUGH = [through()];
const WRAP = [wrap()];
const FOLD = [fold()];

const CLOCK = ["9:59", "10:00"];
const GREETING = ["Hello", "Hello\nworld."];
const DAY = ["Good\nmorning.", "Good\nevening."];
const STEPS = ["One step\nat a time.", "One day\nat a time."];

export const PortalDemo = () => (
  <>
    <Compare
      values={[
        "POOL",
        "LOOP",
        "07:59",
        "08:00",
        "08:01",
        "Hello",
        "Hello!",
        "Hello\nworld.",
        ...CLOCK,
        "Café",
        "Déjà vu.",
        "Try this.",
        "It fits!",
        "MOOD",
        "DOOM",
        "Ready?",
        "Set.",
        "Go!",
        "ZOOM",
      ]}
      plugins={THROUGH}
      note="portal() · Through"
    />
    <Compare
      values={[
        "ROOM",
        "MOOR",
        "Around\nthe world",
        "Across\nthe sea",
        "NORTH",
        "SOUTH",
        "First\nSecond\nThird",
        "Third\nSecond\nFirst",
        ...CLOCK,
        "POOL",
        "LOOP",
        ...DAY,
        "TOOL",
        "LOOT",
      ]}
      plugins={WRAP}
      note="portal() · Wrap"
    />
    <Compare
      values={[
        ...STEPS,
        "Cold",
        "Gold",
        "Bold",
        ...GREETING,
        "In the\nmiddle of\nthe night.",
        "In the\nmiddle of\nthe day.",
        "12,480",
        "12,489",
        ...DAY,
        "Café",
        "Déjà vu.",
        "Encore.",
      ]}
      plugins={FOLD}
      note="portal() · Fold"
    />
  </>
);
