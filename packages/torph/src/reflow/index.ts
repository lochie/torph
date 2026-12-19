import { BASE_DEFAULTS, type BaseMorphOptions } from "../lib/utils/types";
import { resolveEase } from "../lib/utils/spring";
import { changed, measure, paint, type Word } from "./layout";
import { flights, stops, type ReflowMotion } from "./motion";
import { routes, reveal } from "./routes";

export type { ReflowMotion };

export type ReflowOptions = Pick<
  BaseMorphOptions,
  "duration" | "ease" | "respectReducedMotion" | "disabled"
> & { motion?: ReflowMotion };

function frame(word: Word, box: DOMRect, left: number, top: number) {
  return {
    transform: `translate(${word.x + left - box.x}px,${word.y + top - box.y}px) scale(${word.width / box.width},${word.height / box.height})`,
  };
}

/** Follow the existing words of a paragraph when its line breaks change. */
export function createReflow(
  element: HTMLElement,
  options: ReflowOptions = {},
) {
  const doc = element.ownerDocument;
  const win = doc.defaultView!;
  const range = doc.createRange();
  function bounds(span: HTMLElement) {
    range.selectNodeContents(span);
    return range.getBoundingClientRect();
  }
  const { ease, duration } = resolveEase(
    options.ease ?? BASE_DEFAULTS.ease,
    options.duration ?? BASE_DEFAULTS.duration,
  );
  const media =
    options.respectReducedMotion === false
      ? null
      : win.matchMedia("(prefers-reduced-motion: reduce)");
  let movedByScroll = false;
  let destroyed = false;
  let last: ReturnType<typeof measure> = null;
  let flight: {
    layer: HTMLElement;
    spans: HTMLElement[];
    animations: Animation[];
    fadeUntil: number;
    motion: ReflowMotion;
  } | null = null;

  function cancel() {
    const current = flight;
    if (!current) return;
    flight = null;
    current.layer.remove();
    for (const a of current.animations) a.cancel();
  }

  function refresh() {
    if (destroyed) return false;
    const selection = doc.getSelection();
    if (
      options.disabled ||
      media?.matches ||
      !(duration > 0 && Number.isFinite(duration)) ||
      typeof element.animate !== "function" ||
      doc.hidden
    ) {
      cancel();
      last = null;
      return false;
    }
    const next = measure(element);
    const previous = last;
    last = next;
    if (
      !next ||
      !previous ||
      element.contains(doc.activeElement) ||
      next.text !== previous.text ||
      (selection &&
        !selection.isCollapsed &&
        selection.containsNode(element, true))
    ) {
      cancel();
      return false;
    }
    const dx = movedByScroll ? 0 : previous.left - next.left;
    const dy = movedByScroll ? 0 : previous.top - next.top;
    movedByScroll = false;
    if (!changed(previous, next) && Math.abs(dx) < 0.1 && Math.abs(dy) < 0.1)
      return false;
    const motion = options.motion ?? "fade";
    const opacity =
      flight?.motion === "fade"
        ? flight.spans.map((span) => Number(win.getComputedStyle(span).opacity))
        : undefined;
    const from = flight
      ? flight.spans.map((span, i) => {
          const { x, y, width, height } = bounds(span);
          return {
            text: next.words[i]!.text,
            x: x - next.left,
            y: y - next.top,
            width,
            height,
          };
        })
      : previous.words.map((word) => ({
          ...word,
          x: word.x + dx,
          y: word.y + dy,
        }));
    const fadeUntil = flight?.fadeUntil ?? 0;
    cancel();

    for (
      let ancestor = element.parentElement;
      ancestor;
      ancestor = ancestor.parentElement
    ) {
      const parent = win.getComputedStyle(ancestor);
      if (
        parent.transform !== "none" ||
        parent.opacity !== "1" ||
        parent.filter !== "none"
      )
        return false;
    }
    const style = win.getComputedStyle(element);
    if (
      style.writingMode !== "horizontal-tb" ||
      style.visibility !== "visible" ||
      style.opacity !== "1" ||
      style.transform !== "none"
    )
      return false;
    if (motion !== "fade" && opacity && !reveal(from, opacity)) return false;
    const blocked =
      motion === "fade"
        ? routes(from, next.words, opacity ?? from.map(() => 1))
        : undefined;
    if (blocked === null) return false;
    const paths =
      motion === "fade" ? undefined : flights(from, next.words, motion);
    const layer = doc.createElement("div");
    layer.setAttribute("torph-reflow", "");
    layer.setAttribute("aria-hidden", "true");
    layer.inert = true;
    layer.style.cssText =
      "all:initial;position:fixed;inset:0;z-index:2147483646;overflow:clip;pointer-events:none;user-select:none;visibility:hidden";
    const spans = paint(element, layer, next.fragments);
    doc.body.append(layer);
    const boxes = spans.map(bounds);
    if (boxes.some((box) => !box.width || !box.height)) {
      layer.remove();
      return false;
    }
    // Reuse the initial fade delay across resizes so movement cannot stall.
    const now = win.performance.now();
    const delay = blocked?.some(
      ({ enter }, i) => enter < 0.45 && (opacity?.[i] ?? 1) > 0,
    )
      ? fadeUntil > now
        ? fadeUntil - now
        : Math.min(duration * 0.12, 48)
      : 0;
    const timing = {
      duration: duration - delay,
      delay,
      easing: ease,
      fill: "both" as const,
    };
    const animations: Animation[] = [];
    const current = {
      layer,
      spans,
      animations,
      motion,
      fadeUntil: now + delay,
    };
    flight = current;
    try {
      spans.forEach((span, i) => {
        const rect = boxes[i]!;
        span.style.transformOrigin = `${rect.x}px ${rect.y}px`;
        const start = frame(from[i]!, rect, next.left, next.top);
        const end = frame(next.words[i]!, rect, next.left, next.top);
        const path = paths?.[i];
        if (
          start.transform === end.transform &&
          !path?.some((word) => word.y !== from[i]!.y)
        )
          span.style.transform = end.transform;
        else if (path)
          animations.push(
            span.animate(
              path.map((word, k) => ({
                ...frame(word, rect, next.left, next.top),
                offset:
                  ease === BASE_DEFAULTS.ease
                    ? stops[k]!
                    : k / (stops.length - 1),
              })),
              timing,
            ),
          );
        else animations.push(span.animate([start, end], timing));
        if (!blocked) return;
        const alpha = opacity?.[i] ?? 1;
        const { enter, leave } = blocked[i]!;
        if (leave || alpha < 1) {
          // Opacity and transforms share the same eased timeline.
          const early = enter < 0.45;
          const frames: Keyframe[] = [
            { opacity: early ? 0 : alpha, offset: 0 },
          ];
          if (leave) {
            if (!early)
              frames.push(
                { opacity: alpha, offset: enter - 0.45 },
                { opacity: 0, offset: enter },
              );
            frames.push({ opacity: 0, offset: leave });
          }
          frames.push({ opacity: 1, offset: 1 });
          animations.push(span.animate(frames, timing));
          if (early && alpha > 0)
            animations.push(
              span.animate([{ opacity: alpha }, { opacity: 0 }], {
                duration: delay,
                fill: "backwards",
              }),
            );
        }
      });
      animations.push(
        element.animate({ opacity: [0, 0] }, { duration, fill: "both" }),
      );
      layer.style.visibility = "visible";
      void Promise.allSettled(animations.map((a) => a.finished)).then(() => {
        if (flight === current) cancel();
      });
      return true;
    } catch (error) {
      cancel();
      throw error;
    }
  }

  const events = new win.AbortController();
  const signal = events.signal;
  const observer =
    typeof win.ResizeObserver === "function"
      ? new win.ResizeObserver(refresh)
      : null;
  const content = new win.MutationObserver(refresh);
  function reset() {
    cancel();
    last = null;
    refresh();
  }
  observer?.observe(element);
  content.observe(element, {
    attributes: true,
    attributeFilter: ["class", "dir", "style", "hidden", "lang"],
    childList: true,
    characterData: true,
    subtree: true,
  });
  doc.fonts?.addEventListener("loadingdone", refresh, { signal });
  media?.addEventListener("change", reset, { signal });
  doc.addEventListener("visibilitychange", reset, { signal });
  // Closed details can retain the last measured size without a resize notification.
  doc.addEventListener(
    "toggle",
    (event) => {
      if (
        event.target instanceof win.HTMLDetailsElement &&
        event.target.contains(element)
      )
        reset();
    },
    { signal, capture: true },
  );
  win.addEventListener(
    "scroll",
    () => {
      movedByScroll = true;
      cancel();
    },
    {
      signal,
      capture: true,
      passive: true,
    },
  );
  element.addEventListener("focusin", cancel, { signal });
  element.addEventListener("pointerdown", cancel, { signal });
  doc.addEventListener(
    "selectionchange",
    () => {
      const selection = doc.getSelection();
      if (
        selection &&
        !selection.isCollapsed &&
        selection.containsNode(element, true)
      )
        cancel();
    },
    { signal },
  );
  refresh();
  return {
    refresh,
    cancel,
    destroy() {
      destroyed = true;
      cancel();
      last = null;
      events.abort();
      observer?.disconnect();
      content.disconnect();
    },
  };
}
