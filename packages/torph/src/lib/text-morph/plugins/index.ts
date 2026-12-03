import type { TorphPlugin } from "../plugin";
import { FADE, fade } from "./fade";
import { GROUPS, groups } from "./groups";
import { NUMBERS, numbers } from "./numbers";
import { SCALE, scale } from "./scale";

export { fade, groups, numbers, scale };

const CLASSIC_PLUGIN = {
  ...NUMBERS,
  ...GROUPS,
  ...SCALE,
  name: "classic",
  // The fade as plain text's own kind, not `animate`: a plugin spread over this keeps whichever hooks it doesn't set.
  kinds: { ...NUMBERS.kinds, text: FADE.animate.text },
} satisfies TorphPlugin;

/** torph's own look as one plugin: numbers, grouped replacements, a fade and a scale. Spread it into yours to build on it. */
export const classic = () => CLASSIC_PLUGIN;

// Built once: every instance without `plugins` shares it, so wrappers see the same set each render.
export const CLASSIC: readonly TorphPlugin[] = [CLASSIC_PLUGIN];
