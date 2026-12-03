import type { TorphPlugin } from "../plugin";
import {
  animateGroupEnter,
  animateGroupExit,
  GROUP_MIN,
} from "../utils/replace-animate";

export const GROUPS = {
  name: "groups",
  runs: {
    claim: (run) => run.length >= GROUP_MIN,
    enter: animateGroupEnter,
    exit: animateGroupExit,
  },
} satisfies TorphPlugin;

/** A long run of text replaced whole recedes and arrives as one shape, rather than letter by letter. */
export const groups = () => GROUPS;
