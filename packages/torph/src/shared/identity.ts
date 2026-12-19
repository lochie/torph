import { claimant, pluginIds, type AnyPlugin } from "../lib/text-morph/plugin";
import { createIdAllocator } from "../lib/text-morph/utils/segment";
import { diffSegments } from "../lib/text-morph/utils/diff";
import type { Segment } from "../lib/utils/types";
import { match, segmentText, type Letter } from "./letters";

const valueOf = (letters: Letter[]) =>
  letters.map((l) => (l.gap ?? "") + l.text).join("");

// A plugin can join measured glyphs, but never split a ligature or span two lines.
function project(letters: Letter[], parts: Segment[]) {
  const result: Letter[] = [];
  let at = 0;
  let gap = "";
  for (const segment of parts) {
    if (!segment.string.trim()) {
      gap += segment.string;
      continue;
    }
    const first = letters[at++];
    if (!first) return;
    let text = first.text;
    let rect = first.rect;
    while (text.length < segment.string.length) {
      const next = letters[at++];
      if (
        !next ||
        next.face !== first.face ||
        Math.abs(rect.y - next.rect.y) > 1
      )
        return;
      text += (next.gap ?? "") + next.text;
      const left = Math.min(rect.left, next.rect.left);
      rect = new DOMRect(
        left,
        rect.y,
        Math.max(rect.right, next.rect.right) - left,
        rect.height,
      );
    }
    if (
      text.replaceAll("\u00a0", " ") !==
      segment.string.replaceAll("\u00a0", " ")
    )
      return;
    result.push({ ...first, gap, text, rect, segment });
    gap = "";
  }
  if (at === letters.length) return result;
}

export function identify(
  before: Letter[],
  after: Letter[],
  plugins: readonly AnyPlugin[],
  locale: Intl.LocalesArgument,
  duration: number,
) {
  const from = valueOf(before),
    to = valueOf(after);
  const change = { from, to };
  const alloc = createIdAllocator();
  const tween = plugins.find((p) => p.tween)?.tween?.(from, to, { duration });
  if (tween?.length && tween.at(-1)?.value === to) {
    const id = alloc.take(from);
    const a = project(before, [{ string: from, id }]);
    const b = project(after, [{ string: to, id }]);
    if (a && b) return { change, moves: [{ from: a[0]!, to: b[0]! }], tween };
  }
  const whole = plugins.find((p) => p.whole);
  const cut = (value: string, previous: Segment[]) =>
    whole?.whole?.(value, {
      previous,
      locale,
      id: pluginIds(whole, alloc),
    });
  const fold = plugins.find((p) => p.fold)?.fold;
  const byText = (l: Letter) => fold?.(l.text) ?? l.text;
  const claimed = (value: string) =>
    value
      .split(/\s+/u)
      .some((word) => word && claimant(plugins, word, { locale }));
  if (whole || claimed(from) || claimed(to)) {
    const active = [...plugins, { name: "shared", letters: true }];
    const old = cut(from, []) ?? segmentText(from, locale, active);
    for (const part of old) alloc.reserve(part.id);
    const next = cut(to, old);
    const a = project(before, old);
    const b = project(
      after,
      next ?? diffSegments(old, to, locale, { plugins: active }).segments,
    );
    if (a && b) return { change, moves: match(a, b, (l) => l.segment!.id) };
  }
  return { change, moves: match(before, after, byText) };
}

export function boxIds(letters: Letter[]) {
  const alloc = createIdAllocator();
  return letters.map((letter) => alloc.take(letter.segment?.id ?? letter.text));
}
