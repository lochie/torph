import { segmentText } from "../lib/text-morph/utils/segment";
import type { Segment } from "../lib/utils/types";
import { ligate, readShaping } from "../lib/text-morph/utils/ligature";

export { segmentText };

export type Unit = "letter" | "word" | "label";
export type Letter = {
  text: string;
  gap?: string;
  segment?: Segment;
  order: number;
  rect: DOMRect;
  face: ReturnType<typeof faceOf>;
  blend?: { face: ReturnType<typeof faceOf>; opacity: number };
  color: string;
  opacity: number;
};

export type Move = {
  from?: Letter;
  to?: Letter;
};

function faceOf(style: CSSStyleDeclaration) {
  return {
    fontFamily: style.fontFamily,
    fontSize: style.fontSize,
    fontWeight: style.fontWeight,
    fontStyle: style.fontStyle,
    fontStretch: style.fontStretch,
    fontVariationSettings: style.fontVariationSettings,
    fontFeatureSettings: style.fontFeatureSettings,
    fontVariant: style.fontVariant,
    letterSpacing: style.letterSpacing,
    wordSpacing: style.wordSpacing,
    textTransform: style.textTransform,
    direction: style.direction,
  };
}

const letters = [{ name: "shared", letters: true }];

function split(
  text: string,
  style: CSSStyleDeclaration,
  locale: Intl.LocalesArgument,
  unit: Unit,
) {
  if (unit === "label") return [text];
  if (unit === "word") {
    if (typeof Intl.Segmenter !== "function") return text.split(/(\s+)/u);
    return Array.from(
      new Intl.Segmenter(locale, { granularity: "word" }).segment(text),
      (part) => part.segment,
    );
  }
  if (typeof Intl.Segmenter !== "function") return [text];
  return ligate(segmentText(text, locale, letters), readShaping(style)).map(
    (part) => part.string,
  );
}

// The overlay lives outside the label's subtree, including its stacking contexts.
function opacityOf(element: HTMLElement) {
  let opacity = 1;
  for (
    let el: HTMLElement | null = element;
    el && el !== document.body;
    el = el.parentElement
  ) {
    const style = getComputedStyle(el);
    if (style.display === "none" || (style.rotate && style.rotate !== "none"))
      return 0;
    if (style.transform && style.transform !== "none") {
      const m = new DOMMatrixReadOnly(style.transform);
      if (!m.is2D || m.b || m.c || m.a <= 0 || m.d <= 0) return 0;
    }
    opacity *= Number(style.opacity || 1);
  }
  return opacity;
}

export function measure(
  elements: HTMLElement[],
  locale: Intl.LocalesArgument,
  unit: Unit = "letter",
) {
  const result: Letter[] = [];
  let budget = 1024;
  let gap = "";
  const range = document.createRange();
  for (const element of elements) {
    if (!element.isConnected || element.ownerDocument !== document) return [];
    // A settled Torph label also contains a screen-reader copy.
    const host =
      element.querySelector<HTMLElement>(":scope > [torph-text]") ?? element;
    if (
      host.querySelector(
        "[torph-sr], [data-shared-id], svg, img, canvas, input, button",
      )
    )
      return [];
    if (result.length) gap += "\n";
    const nodes = document.createTreeWalker(
      host,
      NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT,
    );
    const start = result.length;
    for (let node = nodes.nextNode(); node; node = nodes.nextNode()) {
      if (node.nodeType !== Node.TEXT_NODE) {
        if (node.nodeName === "BR") gap += "\n";
        continue;
      }
      const text = node.textContent!;
      budget -= text.length;
      if (budget < 0) return [];
      if (!text.trim()) {
        gap += text;
        continue;
      }
      const parent = node.parentElement!;
      const style = getComputedStyle(parent);
      if (style.visibility === "hidden" || style.visibility === "collapse")
        continue;
      if (style.writingMode && style.writingMode !== "horizontal-tb") return [];
      const opacity = opacityOf(parent);
      if (!opacity) return [];
      const face = faceOf(style);
      let offset = 0;
      for (const string of split(text, style, locale, unit)) {
        const end = offset + string.length;
        if (string.trim() && string !== "\u200b") {
          range.setStart(node, offset);
          range.setEnd(node, end);
          if (string.length > 1 && range.getClientRects().length > 1) return [];
          const rect = range.getBoundingClientRect();
          if (rect.height && rect.width) {
            result.push({
              text: string,
              gap,
              order: result.length,
              rect,
              face,
              color: style.color,
              opacity,
            });
            gap = "";
            if (result.length > 128) return [];
          }
        } else gap += string;
        offset = end;
      }
    }
    if (result.length === start) return [];
    if (unit === "label" && result.length !== start + 1) return [];
  }
  return result;
}

export function match(
  before: Letter[],
  after: Letter[],
  key = (letter: Letter) => letter.text,
): Move[] {
  const free = new Map<string, Letter[]>();
  // Each repeat takes the earliest source still available, even across components.
  for (let i = before.length - 1; i >= 0; i--) {
    const letter = before[i]!;
    const stack = free.get(key(letter));
    if (stack) stack.push(letter);
    else free.set(key(letter), [letter]);
  }
  const moves: Move[] = after.map((to) => ({
    from: free.get(key(to))?.pop(),
    to,
  }));
  for (const remaining of free.values())
    for (const from of remaining) moves.push({ from });
  return moves;
}
