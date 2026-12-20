import type { MotionContext, TorphPlugin } from "../../lib/text-morph/plugin";

type Variant = "pen" | "brush" | "pencil";
type Playback = {
  text: string;
  exit: boolean;
  skip: number;
  remaining?: number;
};
type State = Playback | null;
type Strokes = Readonly<Record<string, readonly string[]>>;

export type HandwritingOptions = {
  variant?: Variant;
  /** Ordered SVG centre lines per grapheme, in a 100-unit em with the baseline at y = 76. */
  strokes?: Strokes;
};

const visible = /[^\s\u200b]/;
const svg = "http://www.w3.org/2000/svg";
const ids = new WeakMap<Strokes, number>();
let serial = 0;

function timing(ctx: MotionContext<State>, exit: boolean) {
  const count = Math.max(1, exit ? ctx.leaving : ctx.arriving);
  const position = exit ? count - 1 - ctx.index : ctx.index;
  const start = !exit && ctx.leaving && !ctx.state ? 0.32 : 0;
  const end = exit && ctx.arriving && !ctx.state ? 0.36 : 1;
  const overlap = ctx.state ? 0 : 1;
  const step = ((end - start) * ctx.duration) / (count + overlap);
  return {
    duration: step * (1 + overlap),
    delay: (start - (ctx.state?.skip ?? 0)) * ctx.duration + step * position,
    easing: ctx.ease,
    direction: exit ? "reverse" : "normal",
    fill: "both",
  } satisfies KeyframeAnimationOptions;
}

// Reveal the original glyph when a typeface supplies no pen paths.
function sweep(variant: Variant) {
  const edge =
    variant === "brush"
      ? [32, 14, 24, 0, 9, -14]
      : variant === "pencil"
        ? [4, 12, 1, 7, -4, 2]
        : [16, 12, 7, 3, -2, -7];
  return [-45, 140].map((x) => ({
    clipPath: `polygon(-50% -25%,${edge.map((d, i) => `${x + d}% ${i * 30 - 25}%`).join(",")},-50% 125%)`,
  }));
}

function nib(variant: Variant) {
  const frames: Keyframe[] = [
    { strokeDashoffset: "1", opacity: 0 },
    { strokeDashoffset: "0.985", opacity: 1, offset: 0.015 },
    { strokeDashoffset: "0", opacity: 1 },
  ];
  if (variant === "brush") {
    frames.splice(2, 0, { strokeWidth: 10, offset: 0.52 });
    frames[0]!.strokeWidth = 2;
  }
  const width = variant === "brush" ? 7 : variant === "pencil" ? 2.5 : 4.5;
  return { variant, frames, width, reveal: sweep(variant) };
}

function draw(
  box: HTMLElement,
  ctx: MotionContext<State>,
  exit: boolean,
  { variant, frames, width, reveal }: ReturnType<typeof nib>,
  strokes?: Strokes,
) {
  const text = box.textContent ?? "";
  if (!visible.test(text) || ctx.signal.aborted || ctx.duration <= 0) return [];
  const options = timing(ctx, exit);
  // Every active stroke shares the same clock, including its initial delay.
  const { signal, state, duration } = ctx;
  function remember(clock: Animation) {
    if (state && state.remaining == null && clock.currentTime != null) {
      state.remaining = Math.max(
        0,
        1 - state.skip - Number(clock.currentTime) / duration,
      );
    }
  }
  const paths = strokes?.[text];
  if (!Array.isArray(paths) || !paths.length) {
    const animation = ctx.animate(box, reveal, options);
    if (state) {
      const stop = () => remember(animation);
      signal.addEventListener("abort", stop, { once: true });
      const done = () => signal.removeEventListener("abort", stop);
      animation.finished.then(done, done);
    }
    return [animation];
  }

  const doc = box.ownerDocument;
  const marker = doc.createElement("span");
  marker.style.cssText =
    "display:inline-block;width:0;height:0;position:relative;vertical-align:baseline;pointer-events:none";
  marker.setAttribute("aria-hidden", "true");
  const image = doc.createElementNS(svg, "svg");
  image.style.cssText =
    "position:absolute;bottom:-.24em;left:0;width:1em;height:1em;max-width:none;max-height:none;overflow:visible";
  image.setAttribute("viewBox", "0 0 100 100");
  image.setAttribute("fill", "none");
  image.setAttribute("stroke", "currentColor");
  image.setAttribute("stroke-linecap", "round");
  image.setAttribute("stroke-linejoin", "round");
  marker.append(image);

  const animations: Animation[] = [];
  const span = options.duration / paths.length;
  for (let i = 0; i < paths.length; i++) {
    const path = doc.createElementNS(svg, "path");
    path.setAttribute("d", paths[i]!);
    path.setAttribute("pathLength", "1");
    path.setAttribute("stroke-dasharray", "1 1");
    path.setAttribute("stroke-width", String(width));
    image.append(path);
    const at = {
      ...options,
      duration: span,
      delay: options.delay + (exit ? paths.length - i - 1 : i) * span,
    };
    animations.push(path.animate(frames, at));
    if (variant === "pencil") {
      const grain = path.cloneNode() as SVGPathElement;
      grain.setAttribute("transform", "translate(-1.6 1.1)");
      grain.setAttribute("stroke-width", "0.85");
      grain.setAttribute("stroke-opacity", "0.45");
      image.append(grain);
      animations.push(grain.animate(frames, at));
    }
  }

  const fill = "-webkit-text-fill-color";
  const previous = box.style.getPropertyValue(fill);
  const priority = box.style.getPropertyPriority(fill);
  box.style.setProperty(fill, "transparent");
  box.prepend(marker);
  function cleanup() {
    signal.removeEventListener("abort", cleanup);
    if (signal.aborted) remember(animations[exit ? 0 : animations.length - 1]!);
    marker.remove();
    box.style.setProperty(fill, previous, priority);
    for (const animation of animations) animation.cancel();
  }
  signal.addEventListener("abort", cleanup, { once: true });
  return Promise.allSettled(animations.map((a) => a.finished)).then(() => {
    if (!signal.aborted) cleanup();
  });
}

/** Write new letters and unwind removed ones, leaving shared letters to Torph. */
export function handwriting({
  variant = "pen",
  strokes,
}: HandwritingOptions = {}): TorphPlugin<State> {
  const pen = nib(variant);
  const playbacks = new WeakMap<HTMLElement, Playback>();
  if (strokes && !ids.has(strokes)) ids.set(strokes, ++serial);
  return {
    name: "handwriting",
    key: variant + ":" + (strokes ? ids.get(strokes) : 0),
    letters: true,
    read(root, _style, { from, to }) {
      const previous = playbacks.get(root);
      if (visible.test(from) && visible.test(to)) {
        playbacks.delete(root);
        return null;
      }
      const exit = !visible.test(to);
      const text = exit ? from : to;
      const skip =
        previous?.text === text && previous.exit !== exit
          ? (previous.remaining ?? 0)
          : 0;
      const playback = { text, exit, skip };
      playbacks.set(root, playback);
      return playback;
    },
    teardown(root) {
      playbacks.delete(root);
    },
    runs: { claim: () => true },
    animate: {
      text: {
        enter: (box, ctx) => draw(box, ctx, false, pen, strokes),
        exit: (box, ctx) => draw(box, ctx, true, pen, strokes),
      },
    },
  };
}
