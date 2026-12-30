import { classic } from "../lib/text-morph/plugins";
import type { TorphPlugin } from "../lib/text-morph/plugin";
import { segmentText } from "../lib/text-morph/utils/segment";

const split = [{ name: "letters", letters: true }];

/** Follow a letter across word boundaries, taking repeated letters in reading order. */
export const independentLetters = {
  letters: true,
  joinRuns: false,
  runs: { claim: () => true },
  read: (_root, _style, { from, to }) => Math.max(2, from.length, to.length),
  whole(value, { previous, locale, id }) {
    // Let Classic match numeric places, including when a label gains digits.
    if (classic().touches(value)) return null;
    const available = new Map<string, string[]>();
    for (let i = previous.length - 1; i >= 0; i--) {
      const part = previous[i]!;
      if (part.kind) continue;
      const ids = available.get(part.string);
      if (ids) ids.push(part.id);
      else available.set(part.string, [part.id]);
    }
    return segmentText(value, locale, split).map(({ string }) => ({
      string,
      id: available.get(string)?.pop() ?? id(),
    }));
  },
} satisfies Partial<TorphPlugin<number>>;
