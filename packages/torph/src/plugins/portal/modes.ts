import type {
  MotionContext,
  RunContext,
  TorphPlugin,
} from "../../lib/text-morph/plugin";
import { counter } from "./counter";

const ID = "torph-portal";
const speeds = [1.8, 2.5, 3];
type Burst = { animations: Animation[]; steps: number; resume: () => void };
const bursts = new WeakMap<AbortSignal, Burst>();

// The signal belongs to a single morph, even when several roots share a plugin.
function defer(root: HTMLElement, signal: AbortSignal, resume: () => void) {
  let burst = bursts.get(signal);
  if (!burst) {
    const animations = root
      .getAnimations({ subtree: true })
      .filter((a) => a.id === ID && a.playState === "running");
    if (!animations.length) return false;
    const pass = { animations, steps: 0, resume };
    bursts.set(signal, pass);
    burst = pass;
    const release = () => {
      clearTimeout(limit);
      signal.removeEventListener("abort", release);
      pass.animations = [];
    };
    // Finish even a paused pass, including when its destination is requested again.
    const end = animations.reduce(
      (max, a) => Math.max(max, Number(a.effect!.getComputedTiming().endTime)),
      0,
    );
    const limit = setTimeout(
      () => {
        for (const a of animations)
          if (a.playState === "paused" || a.playState === "running") a.finish();
      },
      Math.max(260, end),
    );
    signal.addEventListener("abort", release, { once: true });
    void Promise.allSettled(animations.map((a) => a.finished)).then(() => {
      release();
      if (!signal.aborted) pass.resume();
    });
  }
  if (!burst.animations.length) return false;
  burst.resume = resume;
  const speed = speeds[burst.steps++];
  if (speed)
    for (const a of burst.animations)
      if (a.playState === "running") a.updatePlaybackRate(speed);
  return true;
}

function routes() {
  const last = new WeakMap<HTMLElement, number>();
  return (root: HTMLElement) => {
    const prev = last.get(root);
    const variant =
      prev === undefined
        ? Math.floor(Math.random() * 3)
        : (prev + 1 + Math.floor(Math.random() * 2)) % 3;
    last.set(root, variant);
    return { variant, sign: Math.random() < 0.5 ? -1 : 1 };
  };
}

type Route = ReturnType<ReturnType<typeof routes>>;
type Scene = Route & {
  rect: DOMRect;
  from: string;
  to: string;
  before?: Figures;
  after?: Figures;
  hole?: ReturnType<typeof counter>;
  paired: boolean;
  common: boolean;
  wrap?: {
    fromLines: number;
    toLines: number;
    leaving: number;
    active: number;
  };
  targets?: DOMRect[];
  exited?: boolean;
};

const LETTER_LIMIT = 36;
let segmenter: Intl.Segmenter | undefined;
function split(word: string) {
  if (typeof Intl.Segmenter !== "function") return Array.from(word);
  segmenter ??= new Intl.Segmenter(undefined, { granularity: "grapheme" });
  return Array.from(segmenter.segment(word), (s) => s.segment);
}
const numberParts = (value: string) =>
  value.match(/^(\p{Nd}+)([:.,])(\p{Nd}+)$/u);
const trailing = /\p{P}+$/u;
const punctuation = /^\p{P}+$/u;
const paired = (text: string) => /^.OO.$/.test(text);
const chunks = (text: string) => text.match(/\S+|\n|[^\S\n]+/gu) ?? [];
// Split just one anchor word in a paragraph. Keep the remaining words intact.
function focus(text: string) {
  if (text.length <= 12 || (text.length <= LETTER_LIMIT && !/\s/.test(text)))
    return text;
  const words = chunks(text);
  return (
    words.find((w) => w.length <= 24 && /[oO0]/.test(w)) ??
    words.find((w) => w.length <= 12 && w.trim()) ??
    ""
  );
}
const wave = (t: number) => Math.sin(Math.PI * t);
const smooth = (t: number) => t * t * (3 - 2 * t);
function curve(ease: string, pose: (t: number) => Keyframe, steps = 12) {
  const keys = Array.from({ length: steps + 1 }, (_, i) => pose(i / steps));
  keys[steps - 1]!.easing = ease;
  return keys;
}

function track(
  signal: AbortSignal,
  animations: Animation[],
  restore?: () => void,
) {
  const stop = () => {
    for (const a of animations) a.cancel();
    restore?.();
  };
  signal.addEventListener("abort", stop, { once: true });
  return Promise.allSettled(animations.map((a) => a.finished)).then(() => {
    signal.removeEventListener("abort", stop);
    if (!signal.aborted) restore?.();
  });
}

type Flight = (
  boxes: HTMLElement[],
  ctx: RunContext<Scene>,
  enter: boolean,
) => Animation[] | Promise<void>;

function flight(
  key: string,
  run: Flight,
  whole: NonNullable<TorphPlugin["whole"]>,
  prepare?: (
    style: CSSStyleDeclaration,
    from: string,
    to: string,
  ) => Partial<Scene>,
): TorphPlugin<Scene> {
  const next = routes();
  const move = (
    boxes: HTMLElement[],
    ctx: RunContext<Scene>,
    enter: boolean,
  ) => {
    const motion = run(boxes, ctx, enter);
    return Array.isArray(motion) ? track(ctx.signal, motion) : motion;
  };
  return {
    name: "portal",
    defer,
    key,
    whole,
    read(root, style, { from, to }) {
      return {
        ...next(root),
        from,
        to,
        rect: root.getBoundingClientRect(),
        paired: paired(from) && paired(to),
        common: false,
        ...prepare?.(style, from, to),
      };
    },
    runs: {
      claim: () => true,
      enter: (boxes, ctx) => move(boxes, ctx, true),
      exit: (boxes, ctx) => move(boxes, ctx, false),
    },
  };
}

const throughUnits: NonNullable<TorphPlugin["whole"]> = (
  value,
  { id, previous },
) => {
  if (numberParts(value)) return [{ id: id(), string: value }];
  const body = value.replace(trailing, "");
  const suffix = value.slice(body.length);
  const word = focus(body);
  let units: string[];
  if (word === body && body.length <= LETTER_LIMIT) units = split(body);
  else {
    units = chunks(body);
    if (word) units.splice(units.indexOf(word), 1, ...split(word));
  }
  if (suffix)
    units.push(...(suffix.length <= LETTER_LIMIT ? split(suffix) : [suffix]));
  const sameWord =
    (suffix || trailing.test(previous.at(-1)?.string ?? "")) &&
    body ===
      previous
        .map((s) => s.string)
        .join("")
        .replaceAll("\u00a0", " ")
        .replace(trailing, "");
  return units.map((string, i) => {
    const old = previous[i];
    string = string.replaceAll(" ", "\u00a0");
    const keep =
      old?.string === string && (sameWord || punctuation.test(string));
    return { id: keep ? old.id : id(), string };
  });
};

type Figures = { parts: string[]; left: number; right: number };
let ruler: CanvasRenderingContext2D | null | undefined;
function measureFigures(
  text: string,
  style: CSSStyleDeclaration,
): Figures | undefined {
  const match = numberParts(text);
  if (!match) return;
  ruler ??= document.createElement("canvas").getContext("2d");
  if (!ruler) return;
  ruler.font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
  const parts = match.slice(1);
  const spacing = parseFloat(style.letterSpacing) || 0;
  const fixed = style.fontVariantNumeric?.includes("tabular-nums");
  const widths = parts.map(
    (part, i) =>
      ruler!.measureText(fixed && i !== 1 ? "0".repeat(part.length) : part)
        .width +
      part.length * spacing,
  );
  const total = widths[0]! + widths[1]! + widths[2]!;
  if (total > 0)
    return { parts, left: widths[0]! / total, right: widths[2]! / total };
}

// Clip the whole number so fonts like Inter keep the raised colon between digits.
function figures(
  box: HTMLElement,
  value: Figures,
  ctx: RunContext<Scene>,
  enter: boolean,
) {
  const { state, rects, animate, duration, ease, signal } = ctx;
  const { left, right, parts } = value;
  const text = box.textContent!;
  const other = enter ? state.before : state.after;
  const shared = other && parts[1] === other.parts[1];
  if (enter) state.targets = rects;
  const center = (1 + left - right) / 2;
  const layers = parts.map((_, i) => {
    const layer = box.ownerDocument.createElement("span");
    if (i === 1) {
      layer.style.display = "block";
      layer.textContent = text;
    } else {
      layer.style.cssText = "position:absolute;inset:0";
      layer.setAttribute("torph-figure", text);
    }
    const l = i === 0 ? "-1em" : (i === 1 ? left : 1 - right) * 100 + "%";
    const r = i === 2 ? "-1em" : (i === 1 ? right : 1 - left) * 100 + "%";
    layer.style.clipPath = `inset(-1em ${r} -1em ${l})`;
    layer.style.transformOrigin = center * 100 + "% 50%";
    return layer;
  });
  box.replaceChildren(...layers);
  const animations = layers.flatMap((layer, i) => {
    const side = i - 1;
    if (!side && shared && left === other.left && right === other.right) {
      if (!enter) layer.style.visibility = "hidden";
      return [];
    }
    if (!side && shared) {
      if (enter)
        return [animate(layer, { opacity: [0, 0] }, { id: ID, duration })];
      const old = rects[0]!,
        next = state.targets?.[0];
      const dx = next
        ? next.x +
          (next.width * (1 + other.left - other.right)) / 2 -
          old.x -
          old.width * center
        : 0;
      return [
        animate(
          layer,
          { transform: ["none", `translateX(${dx}px)`] },
          { id: ID, duration, easing: ease, fill: "both" },
        ),
      ];
    }
    if (
      shared &&
      parts[i] === other.parts[i] &&
      parts[2 - i]!.length === other.parts[2 - i]!.length
    ) {
      if (!enter) layer.style.visibility = "hidden";
      return [];
    }
    const lag = side === state.sign ? 0.07 : 0;
    const frames = curve(
      ease,
      (t) => {
        const p = smooth(enter ? 1 - t : t);
        const bend = side * state.sign * wave(p);
        return {
          transform: `translateY(${bend * 0.13}em) rotate(${bend * 9}deg) scale(${1 - p})`,
          opacity: Math.min(1, (1 - p) * 5),
        };
      },
      8,
    );
    return [
      animate(layer, frames, {
        delay: duration * (enter ? 0.43 + lag : lag),
        duration: duration * 0.5,
        id: ID,
        fill: "both",
      }),
    ];
  });
  return track(signal, animations, () => {
    if ((enter || signal.aborted) && box.firstChild === layers[0])
      box.textContent = text;
  });
}

export function through() {
  const plugin = flight(
    "through",
    (boxes, ctx, enter) => {
      const { state, rects, animate, duration, ease, line } = ctx;
      const number = enter ? state.after : state.before;
      if (number && duration) return figures(boxes[0]!, number, ctx, enter);
      const { rect, variant, sign, hole, common } = state;
      const pair = state.paired && hole?.char === "O";
      // Exit runs are split at line breaks, arrivals arrive together.
      const gate =
        !enter && state.exited
          ? -1
          : boxes.findIndex((b) => b.textContent === hole?.char);
      if (!enter && gate >= 0) state.exited = true;

      const gap = hole
        ? undefined
        : rects[boxes.findIndex((b) => !b.textContent?.trim())];
      const x = gap ? gap.x + gap.width / 2 : rect.x + rect.width / 2;
      const y = gap ? gap.y + gap.height / 2 : rect.y + rect.height / 2;
      const h = line.height;
      return boxes.flatMap((box, i) => {
        if (!box.textContent?.trim()) return [];
        if (punctuation.test(box.textContent)) {
          const frames = [
            { transform: "translateY(.1em)", opacity: 0 },
            { transform: "none", opacity: 1 },
          ];
          return [
            animate(box, enter ? frames : frames.reverse(), {
              delay: enter ? duration * (boxes.length === 1 ? 0.14 : 0.46) : 0,
              duration: duration * 0.5,
              easing: ease,
              id: ID,
              fill: "both",
            }),
          ];
        }
        const r = rects[i]!;
        const side = pair ? (i < 2 ? -1 : 1) : 0;
        const dx = x - r.x - r.width / 2 + side * h * 0.57;
        const dy =
          y -
          r.y -
          r.height / 2 +
          sign * h * (pair ? side * 0.18 : (variant - 1) * 0.12);
        const isGate = hole && (pair ? i === 1 || i === 2 : i === gate);
        const delay =
          0.09 * Math.min(1, Math.hypot(dx, dy) / Math.max(1, rect.width / 2));
        const span = isGate ? 1 : 0.52;
        const start = isGate ? 0 : enter ? 0.48 - delay : delay;
        const frames = curve(
          ease,
          (t) => {
            const u = enter ? 1 - t : t;
            if (isGate) {
              const p = smooth(Math.min(1, u * 2));
              const scale =
                (1 + p * (pair ? 0.42 : 0.75)) *
                (common ? 1 : 1 - smooth(Math.max(0, 2 * u - 1)));
              const tx = (dx - hole.x * scale * h) * p;
              const ty = (dy - hole.y * scale * h) * p;
              return {
                transform: `translate(${tx}px,${ty}px) scale(${scale})`,
                opacity: common && (enter ? u >= 0.5 : u > 0.5) ? 0 : 1,
              };
            }
            const p = smooth(u);
            const angle =
              sign * (enter ? -1 : 1) * wave(p) * 0.17 * (variant + 1);
            const tx =
              dx - (Math.cos(angle) * dx - Math.sin(angle) * dy) * (1 - p);
            const ty =
              dy - (Math.sin(angle) * dx + Math.cos(angle) * dy) * (1 - p);
            return {
              transform: `translate(${tx}px,${ty}px) rotate(${angle}rad) scale(${(1 - p) ** 1.45})`,
            };
          },
          isGate ? 12 : 8,
        );
        return [
          animate(box, frames, {
            delay: duration * start,
            duration: duration * span,
            id: ID,
            fill: "both",
          }),
        ];
      });
    },
    throughUnits,
    (style, from, to) => {
      const before = measureFigures(from, style);
      const after = measureFigures(to, style);
      const a = before ? "" : focus(from.replace(trailing, "")),
        b = after ? "" : focus(to.replace(trailing, ""));
      const hole = a || b ? counter(style, a, b) : undefined;
      return {
        before,
        after,
        hole,
        common: !!hole && a.includes(hole.char) && b.includes(hole.char),
      };
    },
  );
  plugin.css = "[torph-figure]::before{content:attr(torph-figure)}";
  return plugin;
}

export function wrap() {
  const plugin = flight(
    "wrap",
    (boxes, { state, animate, duration, ease, line, rects, signal }, enter) => {
      const { from, to, variant, sign, rect } = state;
      const wrap = state.wrap!;
      const rows = enter ? wrap.toLines : wrap.fromLines;
      const multi = wrap.fromLines > 1 || wrap.toLines > 1;
      const exchange = state.paired && from[0] === to[3] && from[3] === to[0];
      const vertical = variant !== 0 && !state.paired && !multi;
      if (enter && exchange) state.targets = rects;
      const root = boxes[0]!.parentElement!;
      wrap.active++;
      if (wrap.active === 1)
        root.setAttribute("torph-wrap", vertical ? "y" : "x");
      const animations = boxes.flatMap((box, i) => {
        if (!box.textContent?.trim()) return [];
        const rank = i / Math.max(1, boxes.length - 1);
        const row = rows === 1 ? 0 : enter ? i : wrap.leaving++;
        const lag = multi
          ? (0.12 * row) / Math.max(1, rows - 1)
          : vertical
            ? 0.24 * (sign > 0 ? rank : 1 - rank)
            : 0;
        const side = (i < 2 ? -1 : 1) * (enter ? -1 : 1);
        const dir = exchange
          ? side
          : sign *
            ((multi ? variant === 1 && row % 2 : variant === 2 && i % 2)
              ? -1
              : 1);
        const r = rects[i]!;
        const edge =
          i < 2
            ? r.left + r.width / 2 - rect.left
            : rect.right - r.left - r.width / 2;
        const distance = exchange ? 2 * edge : rect.width;
        const frames = curve(ease, (t) => {
          const p = smooth(t);
          const q = p - Number(enter);
          const arc = wave(t) ** 2;
          if (exchange && (i === 1 || i === 2))
            return {
              transform: `translateX(${((state.targets?.[i]?.x ?? r.x) - r.x) * p}px) scale(${1 - 0.095 * arc}) rotate(${sign * arc * (variant === 2 ? 12 : 0)}deg)`,
              opacity: enter ? 0 : 1,
            };
          const travel = q * dir * distance;
          const alpha = Math.min(1, (1 - Math.abs(q)) * 6);
          if (vertical)
            return {
              transform: `translateY(${q * dir * rect.height}px) scale(${1 - 0.16 * arc},${1 + 0.22 * arc})`,
              opacity: alpha,
            };
          const lift = exchange
            ? sign * side * 0.48 * arc
            : multi
              ? 0
              : arc * Math.sin((p * 2 + rank * 0.84) * Math.PI) * 0.17;
          const tilt = exchange
            ? sign * side * 20 * Math.sin(2 * Math.PI * t) * arc
            : -dir * wave(t) * 8;
          return {
            transform: `translate(${travel}px,${lift * line.height}px) ${exchange ? "rotate" : "skewX"}(${tilt}deg)`,
            opacity: exchange ? 1 : alpha,
          };
        });
        return [
          animate(box, frames, {
            delay: duration * lag,
            duration: duration * (1 - lag),
            id: ID,
            fill: enter ? "backwards" : "both",
          }),
        ];
      });
      return track(signal, animations, () => {
        wrap.active--;
        if (!wrap.active) root.removeAttribute("torph-wrap");
      });
    },
    (value, { id }) => {
      const units = value.includes("\n")
        ? value.split(/(\n)/).filter(Boolean)
        : value.length <= LETTER_LIMIT
          ? split(value)
          : chunks(value);
      return units.map((string) => ({
        id: id(),
        string: string.replaceAll(" ", "\u00a0"),
      }));
    },
    (_, from, to) => ({
      wrap: {
        fromLines: from.split("\n").length,
        toLines: to.split("\n").length,
        active: 0,
        leaving: 0,
      },
    }),
  );
  plugin.css =
    "[torph-wrap]{overflow:clip visible}[torph-wrap=y]{overflow:visible clip}";
  return plugin;
}

type Crease = Route & { frames: Map<string, Keyframe[]> };
export function fold(): TorphPlugin<Crease> {
  const next = routes();
  function turn(
    box: HTMLElement,
    {
      animate,
      duration,
      ease,
      state,
      index,
      arriving,
      leaving,
      line,
      signal,
    }: MotionContext<Crease>,
    enter: boolean,
  ) {
    if (!duration || !box.textContent?.trim()) return [];
    const { sign, variant } = state;
    const rank = index / Math.max(1, (enter ? arriving : leaving) - 1);
    const mid =
      0.5 +
      sign * ((variant === 2 ? Math.abs(2 * rank - 1) : rank) - 0.5) * 0.27;
    const slope =
      variant === 1 ? 0 : variant === 0 ? 0.34 : index % 2 ? 0.42 : -0.42;
    const text = box.textContent;
    const sheets = [-1, 1].map((side, i) => {
      const sheet = box.ownerDocument.createElement("span");
      sheet.style.cssText = i ? "position:absolute;inset:0" : "display:block";
      // Match the projected axis in pixels, including on narrow letters and wide words.
      const edge = side < 0 ? "-1em" : "calc(100% + 1em)";
      const offset = slope * line.height;
      sheet.style.clipPath = `polygon(${edge} -50%,calc(50% - ${offset}px) -50%,calc(50% + ${offset}px) 150%,${edge} 150%)`;
      if (i) sheet.setAttribute("torph-fold", text);
      else sheet.textContent = text;
      return sheet;
    });
    box.replaceChildren(...sheets);
    const animations = sheets.map((sheet, i) => {
      const key = `${enter}/${i}/${slope}`;
      let frames = state.frames.get(key);
      if (!frames) {
        frames = curve(
          ease,
          (t) => {
            const a = enter
              ? 1 - Math.sin((t * Math.PI) / 2)
              : 1 - Math.cos((t * Math.PI) / 2);
            const side = i * 2 - 1;
            const turn = sign * 19 * wave(a);
            return {
              transform: `perspective(2.8em) rotateX(${turn}deg) translateZ(${-0.36 * Math.sin((a * Math.PI) / 2)}em) rotate3d(${slope},1,0,${side * a * 90}deg)`,
              opacity:
                (1 - a * (side === sign ? 0.24 : 0.64)) *
                Math.min(1, (1 - a) * 12),
            };
          },
          8,
        );
        state.frames.set(key, frames);
      }
      return animate(sheet, frames, {
        delay: (enter ? mid : mid - 0.34) * duration,
        duration: duration * 0.34,
        id: ID,
        fill: "both",
      });
    });
    return track(signal, animations, () => {
      if ((enter || signal.aborted) && box.firstChild === sheets[0])
        box.textContent = text;
    });
  }
  return {
    name: "portal",
    defer,
    key: "fold",
    letters: true,
    runs: {
      claim: (parts) =>
        parts.every((part) => !part.kind || part.kind === "text"),
    },
    whole(value, { id, previous }) {
      if (value.length <= LETTER_LIMIT && !paired(value)) return null;
      const units = paired(value) ? Array.from(value) : chunks(value);
      return units.map((part, i) => {
        const string = part.replaceAll(" ", "\u00a0");
        const old = previous[i];
        return { string, id: old?.string === string ? old.id : id() };
      });
    },
    read: (root) => ({ ...next(root), frames: new Map() }),
    css: "[torph-fold]::before{content:attr(torph-fold)}",
    animate: {
      text: {
        enter: (b, c) => turn(b, c, true),
        exit: (b, c) => turn(b, c, false),
      },
    },
  };
}
