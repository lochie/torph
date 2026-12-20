import { resolveEase } from "../lib/utils/spring";
import { BASE_DEFAULTS, type BaseMorphOptions } from "../lib/utils/types";

export type RichTextOptions = Pick<
  BaseMorphOptions,
  "duration" | "ease" | "respectReducedMotion" | "disabled"
> & {
  motion?: "glide" | "arc" | "cascade" | "wave" | "fold";
  /** Briefly fade removed words at their last position. By default they disappear immediately. */
  exit?: "fade";
};

export type RichTextPart = {
  key: string;
  text: string;
  /** Omit the space before punctuation or an adjoining fragment. */
  spaceBefore?: boolean;
} & (
  | { tag?: "span" | "strong" | "em" | "mark" | "code" }
  | { tag: "a"; href: string }
);

type Run = { box: HTMLElement; node: HTMLElement; gap?: Text; suffix?: Text };
type Group = { part: RichTextPart; suffix: string };
type Motion = { node: HTMLElement; frames: Keyframe[]; index: number };
const tags = new Set(["span", "strong", "em", "mark", "code", "a"]);

function group(parts: readonly RichTextPart[], base: string) {
  const groups: Group[] = [];
  const keys = new Set<string>();
  for (const part of parts) {
    if (typeof part.key !== "string" || !part.key || keys.has(part.key))
      throw new TypeError("Rich text needs a unique key for each part");
    keys.add(part.key);
    if (!tags.has(part.tag ?? "span") || typeof part.text !== "string")
      throw new TypeError("Invalid rich text part");
    if (part.tag === "a") {
      const url = new URL(part.href, base);
      if (
        typeof part.href !== "string" ||
        !["http:", "https:", "mailto:", "tel:"].includes(url.protocol)
      )
        throw new TypeError("Unsupported rich text link");
    }
    const previous = groups.at(-1);
    // A closing mark belongs to its neighbour even when the previous sentence ended elsewhere.
    if (
      previous &&
      part.spaceBefore === false &&
      (!part.tag || part.tag === "span") &&
      /^[\p{Pe}\p{Pf}.,;:!?…。！？、，؛،؟]+$/u.test(part.text)
    )
      previous.suffix += part.text;
    else groups.push({ part, suffix: "" });
  }
  return groups;
}

function snapshot({ box, node }: Run) {
  const rect = box.getBoundingClientRect();
  const style = getComputedStyle(node);
  return {
    x: rect.x,
    y: rect.y,
    width: rect.width,
    height: rect.height,
    opacity: getComputedStyle(box).opacity,
    color: style.color,
    weight: style.fontWeight,
    style: style.fontStyle,
    axes: style.fontVariationSettings,
    tag: node.localName,
    text: node.textContent,
  };
}
type Pose = ReturnType<typeof snapshot>;

function lean(style: string) {
  if (style === "italic" || style === "oblique") return "oblique 14deg";
  return style === "normal" ? "oblique 0deg" : style;
}

function plan(
  run: Run,
  old: Pose | undefined,
  index: number,
  motion: RichTextOptions["motion"],
  motions: Motion[],
) {
  const { box, node } = run;
  const fold = motion === "fold";
  if (!old) {
    motions.push({
      node: box,
      index,
      frames: [
        {
          opacity: 0,
          transform: fold
            ? "perspective(12em) rotateX(-80deg)"
            : "translateY(0.25em)",
        },
        { transform: "none", opacity: 1 },
      ],
    });
    return;
  }
  const current = snapshot(run);
  const x = old.x - current.x,
    y = old.y - current.y;
  const start: Keyframe = {},
    end: Keyframe = {};
  if (old.text !== current.text) start.opacity = 0;
  else if (old.opacity !== current.opacity) start.opacity = old.opacity;

  const from: Keyframe = {},
    to: Keyframe = {};
  if (old.color !== current.color) {
    from.color = old.color;
    to.color = current.color;
  }
  const typography =
    old.weight !== current.weight ||
    old.axes !== current.axes ||
    old.style !== current.style;
  if (typography) {
    if (old.weight !== current.weight) {
      from.fontWeight = old.weight;
      to.fontWeight = current.weight;
    }
    if (old.style !== current.style) {
      from.fontStyle = lean(old.style);
      to.fontStyle = lean(current.style);
    }
    if (old.axes !== current.axes) {
      from.fontVariationSettings = old.axes;
      to.fontVariationSettings = current.axes;
    }
    // Reserve the destination advance while the glyphs change width. Neighbours keep their final line breaks.
    if (
      current.width &&
      node.getClientRects().length === 1 &&
      !/\s/u.test(current.text ?? "")
    ) {
      start.width = end.width = getComputedStyle(box).width;
      start.whiteSpace = end.whiteSpace = "nowrap";
      start.textAlign = end.textAlign = "start";
    }
  }
  if (Object.keys(from).length)
    motions.push({ node, index, frames: [from, to] });
  const frames = [start];
  if (x || y) {
    start.transform = `translate(${x}px,${y}px)`;
    end.transform = "translate(0px,0px)";
    if (motion === "arc" && Math.abs(x) > 8) {
      const lift =
        Math.min(current.height * 0.8, Math.abs(x) * 0.25) * Math.sign(x);
      for (const t of [0.25, 0.5, 0.75])
        frames.push({
          transform: `translate(${x * (1 - t)}px,${y * (1 - t) + 4 * t * (1 - t) * lift}px)`,
        });
    }
  }
  const changed = old.tag !== current.tag || old.text !== current.text;
  if (motion === "wave" || (fold && changed)) {
    // Leave space for the crest even with the default fast ease-out.
    const pose = (t: number, amount: number) => {
      const lift = fold ? 0 : amount * current.height * 0.34;
      const move = `translate(${x * (1 - t)}px,${y * (1 - t) - lift}px)`;
      return fold
        ? move + ` perspective(12em) rotateX(${-68 * amount}deg)`
        : move;
    };
    start.transform = pose(0, 0);
    frames.push(
      { offset: 0.68, transform: pose(0.68, 1) },
      { offset: 0.935, transform: pose(0.935, fold ? -0.12 : 0.12) },
    );
    end.transform = pose(1, 0);
  }
  if (Object.keys(start).length)
    motions.push({ node: box, index, frames: [...frames, end] });
}

function keepSelection(root: HTMLElement) {
  const selection = root.ownerDocument.getSelection();
  if (!selection || selection.isCollapsed) return;
  const {
    anchorNode: a,
    focusNode: b,
    anchorOffset: start,
    focusOffset: end,
  } = selection;
  if (
    !a ||
    !b ||
    a.nodeType !== 3 ||
    b.nodeType !== 3 ||
    !root.contains(a) ||
    !root.contains(b)
  )
    return;
  return () => {
    if (
      root.contains(a) &&
      root.contains(b) &&
      (selection.anchorNode !== a ||
        selection.focusNode !== b ||
        selection.anchorOffset !== start ||
        selection.focusOffset !== end)
    )
      selection.setBaseAndExtent(
        a,
        Math.min(start, a.nodeValue!.length),
        b,
        Math.min(end, b.nodeValue!.length),
      );
  };
}

// Build both sides around the active link. Even a synchronous reinsert would blur it.
function arrange(root: HTMLElement, order: Node[]) {
  const active = root.ownerDocument.activeElement;
  const pivot = active ? order.findIndex((node) => node.contains(active)) : -1;
  let next: Node | null = null;
  for (let i = order.length - 1; i >= 0; i--) {
    const node = order[i]!;
    if (i !== pivot && (node.parentNode !== root || node.nextSibling !== next))
      root.insertBefore(node, next);
    next = node;
  }
}

// Copy appearance only. Links and listeners leave the document immediately.
function departing({ box, node, suffix }: Run) {
  const rect = box.getBoundingClientRect();
  if (!rect.width || !rect.height) return;
  const doc = box.ownerDocument;
  const outer = doc.createElement("span");
  const inner = doc.createElement("span");
  const face = (source: HTMLElement, target: HTMLElement) => {
    const style = getComputedStyle(source);
    for (const key of [
      "font-family",
      "font-size",
      "font-weight",
      "font-style",
      "font-stretch",
      "font-variation-settings",
      "font-feature-settings",
      "font-kerning",
      "line-height",
      "letter-spacing",
      "word-spacing",
      "white-space",
      "text-transform",
      "text-align",
      "text-decoration",
      "text-shadow",
      "color",
      "background-color",
      "border-radius",
      "padding",
      "direction",
      "opacity",
    ])
      target.style.setProperty(key, style.getPropertyValue(key));
  };
  face(box, outer);
  face(node, inner);
  Object.assign(outer.style, {
    position: "absolute",
    left: rect.left + "px",
    top: rect.top + "px",
    width: rect.width + "px",
  });
  inner.textContent = node.textContent;
  outer.append(inner, suffix?.data ?? "");
  return outer;
}

/** Owns the contents of a dedicated inline or block container. */
export function createRichText(
  root: HTMLElement,
  options: RichTextOptions = {},
) {
  const doc = root.ownerDocument;
  const { ease, duration } = resolveEase(
    options.ease ?? BASE_DEFAULTS.ease,
    options.duration ?? BASE_DEFAULTS.duration,
  );
  const media =
    options.respectReducedMotion === false
      ? null
      : doc.defaultView?.matchMedia("(prefers-reduced-motion: reduce)");
  let runs = new Map<string, Run>();
  let destroyed = false;
  const playing = new Set<Animation>();
  let exitLayer: HTMLElement | undefined;
  function clearExit() {
    if (!exitLayer) return;
    exitLayer.remove();
    exitLayer = undefined;
    doc.defaultView?.removeEventListener("scroll", clearExit, true);
    doc.defaultView?.removeEventListener("resize", clearExit);
  }
  function stop() {
    clearExit();
    for (const animation of playing) animation.cancel();
    playing.clear();
  }
  function changed() {
    if (media?.matches) stop();
  }
  media?.addEventListener("change", changed);

  function update(parts: readonly RichTextPart[]) {
    if (destroyed) return;
    const groups = group(parts, doc.baseURI);
    if (runs.size && groups.length === runs.size) {
      const current = runs.entries();
      if (
        groups.every(({ part, suffix }, index) => {
          const [key, run] = current.next().value!;
          return (
            key === part.key &&
            run.node.localName === (part.tag ?? "span") &&
            run.node.textContent === part.text &&
            (run.suffix?.data ?? "") === suffix &&
            !!run.gap === (index > 0 && part.spaceBefore !== false) &&
            (part.tag !== "a" || run.node.getAttribute("href") === part.href)
          );
        })
      )
        return;
    }
    const animate =
      runs.size > 0 &&
      !options.disabled &&
      !media?.matches &&
      !doc.hidden &&
      Number.isFinite(duration) &&
      duration > 0 &&
      typeof root.animate === "function" &&
      root.isConnected;
    const before = new Map<string, Pose>();
    if (animate)
      for (const {
        part: { key },
      } of groups) {
        const old = runs.get(key);
        if (old) before.set(key, snapshot(old));
      }
    const removed: HTMLElement[] = [];
    if (animate && options.exit === "fade") {
      const retained = new Set(groups.map((g) => g.part.key));
      for (const [key, run] of runs) {
        if (retained.has(key)) continue;
        const copy = departing(run);
        if (copy) removed.push(copy);
      }
    }
    const restore = keepSelection(root);
    stop();
    if (!runs.size) root.replaceChildren();
    const next = new Map<string, Run>();
    const order: Node[] = [];
    for (const { part, suffix } of groups) {
      const tag = part.tag ?? "span";
      const previous = runs.get(part.key);
      const box = previous?.box ?? doc.createElement("span");
      if (!previous) {
        box.style.display = "inline-block";
        box.style.maxWidth = "100%";
        box.style.verticalAlign = "baseline";
      }
      let node = previous?.node;
      if (!node || node.localName !== tag) {
        node = doc.createElement(tag);
        // Keep the text node and any selection endpoints across a change of emphasis.
        node.append(previous?.node.firstChild ?? doc.createTextNode(part.text));
        if (previous) previous.node.replaceWith(node);
        else box.append(node);
      }
      if (node.firstChild!.nodeValue !== part.text)
        node.firstChild!.nodeValue = part.text;
      if (part.tag === "a" && node.getAttribute("href") !== part.href)
        node.setAttribute("href", part.href);
      let tail = previous?.suffix;
      if (suffix) {
        if (!tail) {
          tail = doc.createTextNode(suffix);
          box.append(tail);
        } else if (tail.data !== suffix) tail.data = suffix;
      } else if (tail) {
        tail.remove();
        tail = undefined;
      }
      const gap =
        order.length && part.spaceBefore !== false
          ? (previous?.gap ?? doc.createTextNode(" "))
          : undefined;
      if (gap) order.push(gap);
      order.push(box);
      next.set(part.key, { box, node, gap, suffix: tail });
    }
    for (const [key, old] of runs) {
      const current = next.get(key);
      if (!current) old.box.remove();
      if (old.gap !== current?.gap) old.gap?.remove();
    }
    arrange(root, order);
    restore?.();
    runs = next;
    if (!animate) return;

    const motion = options.motion;
    const motions: Motion[] = [];
    let position = 0;
    for (const [key, run] of runs)
      plan(run, before.get(key), position++, motion, motions);
    const step =
      motion === "wave"
        ? Math.min(0.13, 0.56 / Math.max(1, runs.size - 1)) * duration
        : motion === "cascade"
          ? Math.min(0.075, 0.35 / Math.max(1, runs.size - 1)) * duration
          : 0;
    if (removed.length && doc.body) {
      const layer = doc.createElement("span");
      layer.setAttribute("torph-rich-exit", "");
      layer.setAttribute("aria-hidden", "true");
      layer.inert = true;
      layer.style.cssText =
        "position:fixed;inset:0;pointer-events:none;user-select:none;overflow:hidden";
      layer.append(...removed);
      doc.body.append(layer);
      exitLayer = layer;
      doc.defaultView?.addEventListener("scroll", clearExit, true);
      doc.defaultView?.addEventListener("resize", clearExit);
      const fade = layer.animate([{ opacity: 1 }, { opacity: 0 }], {
        duration: duration * 0.42,
        easing: ease,
        fill: "both",
      });
      playing.add(fade);
      const done = () => {
        playing.delete(fade);
        if (exitLayer === layer) clearExit();
      };
      fade.finished.then(done, done);
    }
    for (const { node, frames, index } of motions) {
      const delay = step * index;
      const animation = node.animate(frames, {
        delay,
        duration: duration - delay,
        easing: ease,
        fill: "backwards",
      });
      playing.add(animation);
      const done = () => playing.delete(animation);
      animation.finished.then(done, done);
    }
  }

  return {
    update,
    destroy() {
      if (destroyed) return;
      destroyed = true;
      media?.removeEventListener("change", changed);
      stop();
      runs.clear();
    },
  };
}
