import type { MotionContext, TorphPlugin } from "../../lib/text-morph/plugin";
import { ghost, temporary } from "../ghost";

const patterns = ["crease", "pleat", "envelope"] as const;
type Pattern = (typeof patterns)[number];
export type OrigamiOptions = {
  direction?: "up" | "down";
  pattern?: Pattern | "random";
};
type State = { start: number; tilt: number };

type Cut = { at: number; phase: 0 | 1; sign: number };
type Panel = { clip: string; joints: Cut[] };

// In local coordinates every crease runs from left to right. Swap axes for a gate fold.
function layout(pattern: Pattern, slope: number, sign: number) {
  const gate = pattern === "envelope";
  const point = (u: number, v: number) => {
    const y = v + (u - 50) * slope;
    return gate ? `${y}% ${u}%` : `${u}% ${y}%`;
  };
  const panel = (low: number, high: number, ...joints: Cut[]): Panel => ({
    clip: `polygon(${point(-60, low)},${point(160, low)},${point(160, high)},${point(-60, high)})`,
    joints,
  });
  const a: Cut = {
    at: pattern === "crease" ? 50 : gate ? 26 : 39,
    phase: 0,
    sign: gate ? sign : -sign,
  };
  const b: Cut = { at: gate ? 74 : 61, phase: 1, sign: gate ? -sign : sign };
  if (pattern === "crease") return [panel(-100, 50, a), panel(50, 200)];
  if (gate)
    return [panel(-100, a.at, a), panel(a.at, b.at), panel(b.at, 200, b)];
  // The second hinge carries the already folded tip with it.
  return [panel(-100, a.at, b, a), panel(a.at, b.at, b), panel(b.at, 200)];
}

const ramp = (t: number, start: number, end: number) => {
  const x = Math.min(1, Math.max(0, (t - start) / (end - start)));
  return x * x * (3 - 2 * x);
};

export function origami({
  direction = "down",
  pattern = "random",
}: OrigamiOptions = {}): TorphPlugin<State> {
  const sign = direction === "down" ? 1 : -1;
  const recent = new WeakMap<HTMLElement, number>();
  function fold(
    box: HTMLElement,
    ctx: MotionContext<State>,
    side: "enter" | "exit" | "persist",
  ) {
    if (!box.textContent?.trim() || !ctx.duration) return [];
    const moving = side === "persist",
      exit = side === "exit";
    if (exit && box.style.opacity === "0") return [];
    const { x, y } = ctx.delta;
    const h = ctx.line.height || 1,
      w = parseFloat(box.style.width) || h * 0.5;
    if (moving && Math.hypot(x, y) < h * 0.36)
      return [
        ctx.animate(
          box,
          [
            { transform: `translate(${x}px,${y}px)` },
            { transform: "none", opacity: 1 },
          ],
          { duration: ctx.duration, easing: ctx.ease },
        ),
      ];

    const kind =
      pattern === "random"
        ? patterns[(ctx.state.start + ctx.index) % patterns.length]!
        : pattern;
    const gate = kind === "envelope";
    const slope =
      kind === "crease" ? ctx.state.tilt * (ctx.index % 2 ? -1 : 1) : 0;
    const axis = gate ? `0,1,0` : `${w},${slope * h},0`;
    const rotate = (degrees: number) => `rotate3d(${axis},${degrees}deg)`;
    const shift = (v: number) =>
      gate ? `translateX(${v}%)` : `translateY(${v}%)`;
    const count = Math.max(ctx.arriving, ctx.leaving);
    const spread = moving || count < 2 ? 0 : 0.18;
    const swap =
      !moving &&
      ctx.leaving &&
      ctx.arriving &&
      (ctx.replaces || ctx.replacedBy);
    const span = (1 - spread) / (swap ? 2 : 1);
    const timing = {
      delay:
        ctx.duration *
        ((spread * ctx.index) / Math.max(1, count - 1) +
          (swap && !exit ? span : 0)),
      duration: ctx.duration * span,
      fill: "both",
    } as const;

    const glyph = ghost(box);
    glyph.replaceChildren();
    glyph.style.transformStyle = "preserve-3d";
    glyph.style.height = h + "px";
    glyph.style.width = w + "px";
    // Offset the eye along the crease so a raised flap shows depth even when seen from the front.
    const eye = (v: number) =>
      gate ? `translateY(${v}%)` : `translate(${v}%,${v * slope}%)`;
    const view = `${eye(38)} perspective(${h * 1.9}px) ${eye(-38)}`;
    // Half a swap lasts about ten frames at 60 Hz. Longer folds need more samples.
    const steps = moving || timing.duration > 250 ? 16 : 8;
    const poses = Array.from({ length: steps + 1 }, (_, i) => {
      const travel = exit ? i / steps : 1 - i / steps;
      const t = moving ? Math.sin(travel * Math.PI) * 0.69 : travel;
      const progress = moving ? ramp(travel, 0, 1) : travel;
      const angles = [
        180 * ramp(t, 0, kind === "crease" ? 0.82 : 0.61),
        180 * ramp(t, 0.34, 0.89),
      ];
      // Hand over the text edge-on. Moving letters keep their own ink all the way through.
      const turn = moving ? 0 : (exit ? 1 : -1) * sign * 90 * ramp(t, 0.67, 1);
      return {
        angles,
        turn,
        transform: `translate(${x * progress}px,${y * progress}px) ${view} ${rotate(turn)}`,
        transformOrigin: "50% 50%",
      };
    });
    const hidden = ctx.animate(
      box,
      [{ opacity: moving ? 1 : 0 }, { opacity: exit ? 0 : 1 }],
      {
        ...timing,
        fill: exit ? "forwards" : "backwards",
      },
    );
    const camera = glyph.animate(
      poses.map(({ transform, transformOrigin }) => ({
        transform,
        transformOrigin,
      })),
      timing,
    );
    const motion = [camera];
    for (const { clip, joints } of layout(kind, slope, sign)) {
      const plane = box.ownerDocument.createElement("span");
      plane.style.cssText =
        "position:absolute;inset:0;pointer-events:none;opacity:0;backface-visibility:visible";
      // Chromium can drop a neighbouring face when the rotating plane itself is clipped.
      const ink = box.ownerDocument.createElement("span");
      ink.style.cssText =
        "position:absolute;inset:0;backface-visibility:visible";
      ink.textContent = box.textContent;
      ink.style.clipPath = clip;
      plane.append(ink);
      glyph.append(plane);
      const frames = poses.map(({ angles, turn }, i) => {
        let angle = turn;
        const transform = joints
          .map((joint) => {
            const bend = angles[joint.phase]! * joint.sign;
            angle += bend;
            return `${shift(joint.at - 50)} ${rotate(bend)} ${shift(50 - joint.at)}`;
          })
          .join(" ");
        const normal = Math.cos((angle * Math.PI) / 180);
        const shade =
          0.67 * (1 - Math.abs(normal)) + 0.36 * Math.max(0, -normal);
        return {
          transform: transform || "none",
          color: `color-mix(in srgb, currentColor ${100 - 94 * shade}%, #15161a)`,
          textShadow: `0 ${shade * 0.07}em ${shade * 0.085}em rgb(0 0 0 / ${shade * 0.9})`,
          ...(i === 0 || i === steps ? { opacity: 1 } : {}),
        };
      });
      motion.push(plane.animate(frames, { ...timing, fill: "forwards" }));
    }
    if (exit) motion.push(hidden);
    temporary(glyph, ctx.signal, motion, exit ? undefined : box);
    return exit ? motion : [hidden, ...motion];
  }
  return {
    name: "origami",
    key: direction + ":" + pattern,
    letters: true,
    read(root) {
      const last = recent.get(root);
      const start =
        last === undefined
          ? Math.floor(Math.random() * 3)
          : (last + 1 + Math.floor(Math.random() * 2)) % 3;
      recent.set(root, start);
      return {
        start,
        tilt: pattern === "random" ? 0.2 + Math.random() * 0.22 : 0.3,
      };
    },
    runs: {
      claim: (parts) =>
        parts.every((part) => !part.kind || part.kind === "text"),
    },
    animate: {
      text: {
        enter: (box, ctx) => fold(box, ctx, "enter"),
        exit: (box, ctx) => fold(box, ctx, "exit"),
        persist: (box, ctx) => fold(box, ctx, "persist"),
      },
    },
  };
}
