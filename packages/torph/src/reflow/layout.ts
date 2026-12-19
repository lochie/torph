export type Word = {
  text: string;
  x: number;
  y: number;
  width: number;
  height: number;
};
type Fragment = { text: string; parent: HTMLElement };
export type Layout = { text: string; words: Word[] };

// Offsets, rather than word strings, distinguish repeated words in the same paragraph.
export function ranges(text: string) {
  const parts = [];
  for (const match of text.matchAll(/\S+/gu)) {
    if (parts.length === 256) return [];
    parts.push({
      start: match.index!,
      end: match.index! + match[0].length,
      text: match[0],
    });
  }
  return parts;
}

export function changed(a: Layout, b: Layout) {
  return a.words.some((w, i) => {
    const v = b.words[i]!;
    return (
      Math.abs(w.x - v.x) > 0.1 ||
      Math.abs(w.y - v.y) > 0.1 ||
      Math.abs(w.width - v.width) > 0.1 ||
      Math.abs(w.height - v.height) > 0.1
    );
  });
}

const inline = new Set(
  "A ABBR B BDI BDO BR CITE CODE DEL EM I INS KBD MARK S SAMP SMALL SPAN STRONG SUB SUP TIME U VAR".split(
    " ",
  ),
);

export function measure(element: HTMLElement) {
  if (
    !element.isConnected ||
    element.checkVisibility?.({ visibilityProperty: true }) === false ||
    element.isContentEditable
  )
    return null;
  const { left, top, width, height } = element.getBoundingClientRect();
  if (!width || !height) return null;
  const doc = element.ownerDocument;
  const nodes = doc.createTreeWalker(element, 5);
  const runs: { node: Text; start: number; end: number }[] = [];
  let text = "";
  for (let node = nodes.nextNode(); node; node = nodes.nextNode()) {
    if (node.nodeType === 1) {
      if (!inline.has(node.nodeName)) return null;
      if (node.nodeName === "BR") text += "\n";
      else {
        const style = doc.defaultView!.getComputedStyle(node as Element);
        if (
          style.display !== "inline" ||
          style.visibility !== "visible" ||
          style.opacity !== "1" ||
          style.transform !== "none"
        )
          return null;
      }
    } else if (node.nodeValue) {
      const start = text.length;
      text += node.nodeValue;
      runs.push({ node: node as Text, start, end: text.length });
    }
  }
  const parts = ranges(text);
  if (!parts.length) return null;
  const range = doc.createRange();
  const words: Word[] = [];
  const fragments: Fragment[][] = [];
  let index = 0;
  for (const part of parts) {
    const pieces: Fragment[] = [];
    let x = Infinity,
      y = Infinity,
      right = -Infinity,
      bottom = -Infinity;
    while (index < runs.length && runs[index]!.end <= part.start) index++;
    for (let i = index; i < runs.length && runs[i]!.start < part.end; i++) {
      const { node, start, end } = runs[i]!;
      const a = Math.max(start, part.start),
        b = Math.min(end, part.end);
      range.setStart(node, a - start);
      range.setEnd(node, b - start);
      const rects = range.getClientRects();
      const r = rects[0];
      if (rects.length !== 1 || !r?.width || !r.height) return null;
      if (pieces.length && (r.top >= bottom || r.bottom <= y)) return null;
      x = Math.min(x, r.left);
      y = Math.min(y, r.top);
      right = Math.max(right, r.right);
      bottom = Math.max(bottom, r.bottom);
      pieces.push({ text: text.slice(a, b), parent: node.parentElement! });
    }
    if (!pieces.length) return null;
    fragments.push(pieces);
    words.push({
      text: part.text,
      x: x - left,
      y: y - top,
      width: right - x,
      height: bottom - y,
    });
  }
  return { text, words, left, top, fragments };
}

const properties = [
  "font-family",
  "font-size",
  "font-weight",
  "font-style",
  "font-stretch",
  "font-feature-settings",
  "font-variation-settings",
  "font-variant",
  "font-kerning",
  "letter-spacing",
  "word-spacing",
  "text-transform",
  "text-shadow",
  "line-height",
  "direction",
  "color",
  "text-decoration-line",
  "text-underline-offset",
  "text-decoration-thickness",
  "text-decoration-color",
  "text-decoration-style",
];

// Copy presentation only. The real anchors, selection and focus stay in the document.
export function paint(
  element: HTMLElement,
  layer: HTMLElement,
  fragments: Fragment[][],
) {
  const doc = element.ownerDocument;
  const cache = new Map<HTMLElement, HTMLSpanElement>();
  function templateFor(parent: HTMLElement) {
    const saved = cache.get(parent);
    if (saved) return saved;
    const style = doc.defaultView!.getComputedStyle(parent);
    const template = doc.createElement("span");
    const css = template.style;
    css.cssText =
      "all:initial;white-space:pre;pointer-events:none;user-select:none;visibility:inherit";
    for (const key of properties)
      css.setProperty(key, style.getPropertyValue(key));
    for (
      let p: HTMLElement | null = parent;
      p && p !== element;
      p = p.parentElement
    ) {
      const s = p === parent ? style : doc.defaultView!.getComputedStyle(p);
      if (
        (css.backgroundColor === "initial" || !css.backgroundColor) &&
        s.backgroundColor !== "rgba(0, 0, 0, 0)"
      )
        css.backgroundColor = s.backgroundColor;
      if (css.textDecorationLine === "none" && s.textDecorationLine !== "none")
        css.textDecoration = s.textDecoration;
    }
    cache.set(parent, template);
    return template;
  }
  const face = (parent: HTMLElement) =>
    templateFor(parent).cloneNode(false) as HTMLSpanElement;
  return fragments.map((parts) => {
    const span = face(parts.length === 1 ? parts[0]!.parent : element);
    span.style.position = "absolute";
    span.style.left = span.style.top = "0";
    if (parts.length === 1) span.textContent = parts[0]!.text;
    else
      for (const piece of parts) {
        const bit = face(piece.parent);
        bit.textContent = piece.text;
        span.append(bit);
      }
    layer.append(span);
    return span;
  });
}
