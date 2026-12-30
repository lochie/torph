import type { MotionContext, TorphPlugin } from "../../lib/text-morph/plugin";

export type OpeningOptions = {
  direction?: "down" | "up";
  /** CSS color of the opening that swallows a letter. */
  color?: string;
  /** CSS color of the opening it emerges from. */
  destination?: string;
};

type Phase = "enter" | "exit" | "persist";

function layer(box: HTMLElement) {
  const copy = box.ownerDocument.createElement("span");
  copy.setAttribute("aria-hidden", "true");
  copy.style.cssText = box.style.cssText;
  Object.assign(copy.style, {
    position: "absolute",
    pointerEvents: "none",
    whiteSpace: "pre",
    transform: "none",
  });
  copy.textContent = box.textContent;
  box.before(copy);
  return copy;
}

function temporary(
  node: HTMLElement,
  animation: Animation,
  signal: AbortSignal,
) {
  const done = () => {
    signal.removeEventListener("abort", stop);
    node.remove();
  };
  const stop = () => {
    animation.cancel();
    done();
  };
  signal.addEventListener("abort", stop, { once: true });
  animation.finished.then(done, done);
  return animation;
}

type State = {
  ink: string;
  offset: number;
  from: string;
  to: string;
  sweep: number;
};

function opening(
  box: HTMLElement,
  word: string,
  at: string,
  side: number,
  tint: string,
  timing: { delay: number; duration: number },
  ctx: MotionContext<State>,
) {
  // Invisible type sizes the opening without a layout read.
  const ring = layer(box);
  ring.setAttribute("torph-portal", "");
  if (word) {
    ring.textContent = word;
    ring.style.width = "max-content";
  }
  Object.assign(ring.style, {
    opacity: "0",
    color: "transparent",
    textShadow: "none",
    zIndex: "1",
  });
  const rim = box.ownerDocument.createElement("span");
  rim.style.cssText =
    "position:absolute;inset:50% 0 auto;height:max(5px,.14em);transform:translateY(-50%);box-sizing:border-box;border-radius:50%;border:1px solid currentColor";
  rim.style.color = tint;
  rim.style[side > 0 ? "borderTopColor" : "borderBottomColor"] =
    "color-mix(in srgb,currentColor 32%,transparent)";
  ring.append(rim);
  const pose = (
    offset: number,
    width: number,
    depth: number,
    opacity: number,
  ) => ({
    offset,
    transform: `${at} translateY(${side * 50}%) scale(${width},${depth})`,
    opacity,
    easing: ctx.ease,
  });
  const motion = ring.animate(
    [
      pose(0, 0.1, 0.2, 0),
      pose(0.2, 1.1, 1, 0.65),
      pose(0.8, 1.1, 1, 0.65),
      pose(1, 0.1, 0.2, 0),
    ],
    { delay: timing.delay, duration: timing.duration },
  );
  return temporary(ring, motion, ctx.signal);
}

/** Feed each letter through one opening and draw the emerging part at the other. */
export function original({
  direction = "down",
  color,
  destination = color,
}: OpeningOptions = {}): TorphPlugin<State> {
  const sign = direction === "up" ? -1 : 1;
  function pass(box: HTMLElement, ctx: MotionContext<State>, phase: Phase) {
    const { animate, duration, signal, index, ease, delta, line, state } = ctx;
    if (!duration || signal.aborted || !box.textContent?.trim()) return [];
    const entering = phase === "enter",
      exiting = phase === "exit",
      moving = phase === "persist";
    const origin = moving
      ? `translate(${delta.x}px,${delta.y}px)`
      : "translate(0px,0px)";
    if (moving && Math.hypot(delta.x, delta.y) < line.height * 0.32)
      return [
        animate(
          box,
          [{ transform: origin }, { transform: "none", opacity: 1 }],
          { duration, easing: ease },
        ),
      ];
    if (exiting && box.style.opacity === "0") return [];
    const count = moving
      ? state.to.length
      : Math.max(ctx.arriving, ctx.leaving);
    const order = count > 1 && index < count ? index / (count - 1) : 0;
    const wave =
      state.sweep === 0
        ? order
        : state.sweep === 1
          ? 1 - order
          : Math.abs(2 * order - 1);
    const start = count > 1 ? wave * 0.14 : 0;
    const single = entering ? !ctx.leaving : exiting && !ctx.arriving;
    const span = single ? 0.86 : 0.6;
    const animations: Animation[] = [];
    function draw(out: boolean) {
      const side = out ? sign : -sign;
      const at = out ? origin : "translate(0px,0px)";
      const lag =
        out || single
          ? 0
          : ((index + state.offset) % 3) * (0.09 + Math.random() * 0.04);
      const timing = {
        delay: duration * (start + lag),
        duration: duration * span,
        fill: out ? "both" : "backwards",
      } as const;
      const el = out && moving ? layer(box) : box;
      const alpha = Number(box.style.opacity || 1);
      const tint = (out ? color : destination) ?? state.ink;
      const word = out ? state.from : state.to;
      const whole =
        word.length > 1 &&
        (moving
          ? state.from === state.to &&
            Math.hypot(delta.x, delta.y) > line.height
          : word.length === (out ? ctx.leaving : ctx.arriving));
      const rank = whole ? (word.length - 1) / 2 - index : 0;
      const pull = rank * line.height * 0.075;
      const tilt = (rank === 0 ? (index % 2 ? 1 : -1) : Math.sign(rank)) * side;
      // Translation cancels the masked height, keeping the cut level as the letter narrows.
      const pose = (cut: number, offset: number, bounce = 0): Keyframe => {
        const progress = cut / 100;
        const dy = side * (cut - bounce);
        const slip = progress * pull;
        const skew = tilt * (progress * 6 - bounce * 0.34);
        return {
          offset,
          transform: `${at} translateY(${dy}%) translateX(${slip}px) skewX(${skew}deg) scale(${1 - progress * 0.28 + bounce * 0.009},${1 - bounce * 0.006})`,
          clipPath:
            side > 0 ? `inset(0% -60% ${cut}%)` : `inset(${cut}% -60% 0%)`,
          opacity: cut === 100 ? 0 : alpha,
        };
      };
      const frames = out
        ? [
            pose(0, 0),
            pose(0, 0.12, 4),
            pose(15, 0.31),
            pose(92, 0.92),
            pose(100, 1),
          ]
        : [
            pose(100, 0),
            pose(92, 0.08),
            pose(15, 0.69),
            { ...pose(0, 0.82, 8), easing: ease },
            pose(0, 1),
          ];
      animations.push(
        el === box
          ? animate(el, frames, timing)
          : temporary(el, el.animate(frames, timing), signal),
      );
      if (!whole || index === 0) {
        animations.push(
          opening(
            box,
            whole ? word : "",
            at,
            side,
            tint,
            whole
              ? { delay: 0, duration: duration * (out && !single ? 0.78 : 1) }
              : timing,
            ctx,
          ),
        );
      }
    }
    if (!entering) draw(true);
    if (!exiting) draw(false);
    return animations;
  }
  return {
    name: "portal",
    key: JSON.stringify([direction, color, destination]),
    letters: true,
    read: (_, style, { from, to }) => {
      const joinable = (value: string) =>
        style.direction !== "rtl" &&
        value.length <= 18 &&
        /^[\p{L}\p{N}]+$/u.test(value)
          ? value
          : "";
      return {
        ink: style.color,
        offset: Math.floor(Math.random() * 3),
        sweep: Math.floor(Math.random() * 3),
        from: joinable(from),
        to: joinable(to),
      };
    },
    runs: {
      claim: (parts) =>
        parts.every((part) => !part.kind || part.kind === "text"),
    },
    animate: {
      text: {
        enter: (box, ctx) => pass(box, ctx, "enter"),
        exit: (box, ctx) => pass(box, ctx, "exit"),
        persist: (box, ctx) => pass(box, ctx, "persist"),
      },
    },
  };
}
