import { canvasFont, fontOutline } from "./font";
import { classic } from "../../lib/text-morph/plugins";
import type { TorphPlugin } from "../../lib/text-morph/plugin";
import { transition, pathData, sample, svg, type Outline } from "./outline";

export type GlyphMorphOptions = {
  /** One SVG path per closed contour, outer edge first. Baseline y=0, positive y down. */
  glyphs?: Readonly<Record<string, readonly string[]>>;
  /** Width and height of an em in the supplied paths. */
  unitsPerEm?: number;
  variant?: "morph" | "liquid" | "ink";
};

const empty = {};
const sources = new WeakMap<object, number>();
let serial = 0;

export function glyphMorph({
  glyphs = empty,
  unitsPerEm = 1000,
  variant = "morph",
}: GlyphMorphOptions = {}): TorphPlugin<string> {
  if (!(unitsPerEm > 0 && Number.isFinite(unitsPerEm)))
    throw new RangeError("Invalid unitsPerEm");
  if (!sources.has(glyphs)) sources.set(glyphs, ++serial);
  const shapes = new Map<string, Outline | null>();
  let segmenter: Intl.Segmenter | undefined;
  let language: Intl.LocalesArgument;
  const interrupted = new WeakMap<HTMLElement, Outline>();
  const paths = (char: string) =>
    Object.hasOwn(glyphs, char) && glyphs[char]?.length
      ? glyphs[char]
      : undefined;
  const supported = (char: string) =>
    !!paths(char)?.length ||
    !/[\s\p{Emoji_Presentation}\uFE0F\p{Control}]/u.test(char);
  function shape(char: string, font: string, doc: Document) {
    const outline = paths(char);
    const key = outline ? char : font + "\0" + char;
    if (!outline && doc.fonts?.status === "loading")
      return fontOutline(char, font, unitsPerEm, doc);
    if (!shapes.has(key)) {
      if (shapes.size >= 128) shapes.delete(shapes.keys().next().value!);
      shapes.set(
        key,
        outline
          ? sample(outline, doc)
          : fontOutline(char, font, unitsPerEm, doc),
      );
    }
    return shapes.get(key);
  }
  return {
    ...classic(),
    name: "glyph-morph",
    key: [sources.get(glyphs), unitsPerEm, variant].join(":"),
    letters: true,
    read(_root, style) {
      return canvasFont(style);
    },
    whole(value, { previous, locale, id }) {
      if (typeof Intl.Segmenter !== "function") return null;
      if (!segmenter || language !== locale) {
        language = locale;
        segmenter = new Intl.Segmenter(locale, { granularity: "grapheme" });
      }
      const parts = Array.from(
        segmenter.segment(value),
        ({ segment: string }, i) => ({
          string,
          id: previous[i]?.string === string ? previous[i]!.id : undefined,
        }),
      );
      const byText = new Map<string, string[]>();
      for (let i = previous.length - 1; i >= 0; i--) {
        if (parts[i]?.id !== undefined) continue;
        const { string, id: old } = previous[i]!;
        const stack = byText.get(string);
        if (stack) stack.push(old);
        else byText.set(string, [old]);
      }
      for (const part of parts) part.id ??= byText.get(part.string)?.pop();
      const used = new Set(parts.map((p) => p.id));
      // Reserve exact matches before pairing the remaining supported letters in reading order.
      const free = previous.filter(
        (p) => !used.has(p.id) && supported(p.string),
      );
      let at = 0;
      return parts.map((part) => ({
        string: part.string,
        id:
          part.id ??
          (supported(part.string) ? free[at++]?.id : undefined) ??
          id(),
      }));
    },
    decorate: {
      text: {
        persist(box, { was, duration, ease, animate, signal, state: font }) {
          const text = box.textContent;
          const held = interrupted.get(box);
          if (
            signal.aborted ||
            !was ||
            !text ||
            (was === text && !held) ||
            !supported(was) ||
            !supported(text)
          )
            return;
          const doc = box.ownerDocument;
          const from = held ?? shape(was, font, doc);
          const to = shape(text, font, doc);
          if (!from || !to) return;
          const draw = transition(from, to, variant, unitsPerEm);
          const before = !held && paths(was)?.join("");
          const after = paths(text)?.join("");
          const marker = doc.createElement("span");
          marker.style.cssText =
            "display:inline-block;width:0;height:0;position:relative;vertical-align:baseline;pointer-events:none";
          marker.setAttribute("aria-hidden", "true");
          const image = doc.createElementNS(svg, "svg");
          image.setAttribute(
            "viewBox",
            `0 -${unitsPerEm} ${unitsPerEm} ${unitsPerEm}`,
          );
          // A global max-width: 100% would collapse the image inside the zero-width baseline marker.
          image.style.cssText =
            "position:absolute;bottom:0;left:0;width:1em;height:1em;max-width:none;max-height:none;overflow:visible";
          const path = doc.createElementNS(svg, "path");
          path.setAttribute("fill", "currentColor");
          path.setAttribute("fill-rule", "evenodd");
          image.append(path);
          marker.append(image);
          const fill = "-webkit-text-fill-color";
          const previous = box.style.getPropertyValue(fill);
          const priority = box.style.getPropertyPriority(fill);
          const clock = animate(marker, [{ opacity: 1 }, { opacity: 1 }], {
            duration,
            easing: ease,
            fill: "both",
          });
          box.style.setProperty(fill, "transparent");
          box.prepend(marker);
          let drawn = from,
            frame = 0,
            stopped = false,
            progress = -1;
          function paint() {
            const t = Math.max(
              0,
              Math.min(1, clock.effect?.getComputedTiming().progress ?? 0),
            );
            if (t !== progress) {
              progress = t;
              drawn = draw(t);
              path.setAttribute(
                "d",
                t === 0 && before
                  ? before
                  : t > 0.999 && after
                    ? after
                    : pathData(drawn),
              );
            }
            if (!stopped) frame = requestAnimationFrame(paint);
          }
          function stop() {
            if (stopped) return;
            stopped = true;
            cancelAnimationFrame(frame);
            signal.removeEventListener("abort", stop);
            if (signal.aborted) {
              interrupted.set(box, drawn);
              queueMicrotask(() => interrupted.delete(box));
            }
            marker.remove();
            box.style.setProperty(fill, previous, priority);
            clock.cancel();
          }
          paint();
          signal.addEventListener("abort", stop, { once: true });
          clock.finished.then(stop, stop);
          return [clock];
        },
      },
    },
  };
}
