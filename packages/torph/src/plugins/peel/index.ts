import type { MotionContext, TorphPlugin } from "../../lib/text-morph/plugin";
import { ghost, temporary } from "../ghost";

export type PeelOptions = {
  /** Edge that comes loose first. */
  from?: "top" | "bottom" | "random";
  /** CSS colour of the lifted underside. */
  back?: string;
};
type State = { sign: number; tilt: number };

const strips = [100, 94, 68, 46, 74, 100].map((shade, i) => {
  const a = (Math.max(0, i - 1) * Math.PI * 2) / 9;
  const b = (Math.min(4, i) * Math.PI * 2) / 9;
  return {
    a,
    b,
    shade,
    angle: (a + b) / 2,
    sin: Math.sin(a),
    rise: 1 - Math.cos(a),
  };
});

/** Roll changing characters off the surface and expose the new text underneath. */
export function peel({
  from = "random",
  back = "color-mix(in srgb, currentColor 55%, #9296a0)",
}: PeelOptions = {}): TorphPlugin<State> {
  function lift(box: HTMLElement, ctx: MotionContext<State>, exit: boolean) {
    const { duration, line, state, signal, delta, index, arriving, leaving } =
      ctx;
    if (
      (exit && box.style.opacity === "0") ||
      !duration ||
      signal.aborted ||
      !box.textContent?.trim()
    )
      return [];
    const h = line.height || 1,
      w = parseFloat(box.style.width) || h * 0.52;
    const sign = state.sign;
    const tilt = state.tilt * (index % 2 ? -1 : 1);
    const count = Math.max(arriving, leaving);
    const delay = count > 1 ? (0.24 * index) / (count - 1) : 0;
    const timing = {
      duration: duration * (count > 1 ? 0.76 : 1),
      delay: duration * delay,
      fill: exit ? "forwards" : "backwards",
    } as const;
    const start = -h * 0.55,
      end = h * 0.87;
    const scale = 100 / (h * Math.cos(tilt)),
      slope = (w * Math.tan(tilt)) / h;
    const point = (x: number, s: number) =>
      `${x}% ${50 + sign * s * scale + (x - 50) * slope}%`;
    const cut = (a: number, b: number) =>
      `polygon(${point(-60, a)},${point(160, a)},${point(160, b)},${point(-60, b)})`;
    if (!exit && leaving && ctx.replaces) {
      return [
        ctx.animate(
          box,
          [
            { clipPath: cut(-2 * h, start), opacity: 0 },
            { opacity: 1, offset: 0.17 },
            { clipPath: cut(-2 * h, end), opacity: 1 },
          ],
          timing,
        ),
      ];
    }

    const copy = ghost(box);
    copy.replaceChildren();
    copy.style.height = h + "px";
    copy.style.width = w + "px";
    copy.style.zIndex = "1";
    copy.style.opacity = "0";
    copy.style.perspective = h * 3 + "px";
    const turn = {
      ...timing,
      direction: exit ? "normal" : "reverse",
      fill: "forwards",
    } as const;
    const hidden = ctx.animate(
      box,
      [{ opacity: 0 }, { opacity: exit ? 0 : 1 }],
      timing,
    );
    const roll = copy.animate(
      [
        {
          opacity: exit ? Number(box.style.opacity || 1) : 1,
          transform: "translate(0px,0px)",
        },
        {
          opacity: exit ? Number(box.style.opacity || 1) : 1,
          offset: 0.6,
          easing: ctx.ease,
        },
        { opacity: 0, transform: `translate(${delta.x}px,${delta.y}px)` },
      ],
      turn,
    );
    const motion = [roll];
    // Each strip is a chord of the same cylinder. The last continues along its tangent.
    const radius = h * 0.086;
    for (const [i, { a, b, angle, sin, rise, shade }] of strips.entries()) {
      const plane = box.ownerDocument.createElement("span");
      plane.style.cssText =
        "position:absolute;inset:0;pointer-events:none;backface-visibility:visible";
      plane.textContent = box.textContent;
      if (i) {
        const tint = angle > Math.PI / 2 ? back : "currentColor";
        plane.style.color = `color-mix(in srgb, ${tint} ${shade}%, #18181c)`;
        if (i === strips.length - 1)
          plane.style.textShadow = `0 ${-sign * 0.065}em .055em rgb(0 0 0 / .55)`;
      }
      copy.append(plane);
      const frame = (edge: number) => {
        const high = i === 0 ? h * 2 : edge - radius * a;
        const low = i === strips.length - 1 ? -h * 2 : edge - radius * b;
        const transform = i
          ? `rotate(${tilt}rad) translate3d(0,${sign * (edge - radius * sin)}px,${radius * rise}px) rotateX(${-sign * angle}rad) translateY(${-sign * high}px) rotate(${-tilt}rad)`
          : "none";
        return { clipPath: cut(low - 0.25, high + 0.25), transform };
      };
      motion.push(plane.animate([frame(start), frame(end)], turn));
    }
    if (exit) motion.push(hidden);
    temporary(copy, signal, motion, exit ? undefined : box);
    return exit ? motion : [hidden, ...motion];
  }
  return {
    name: "peel",
    key: from + ":" + back,
    letters: true,
    read: () => ({
      sign:
        from === "bottom" || (from === "random" && Math.random() < 0.5)
          ? -1
          : 1,
      tilt: 0.14 + Math.random() * 0.13,
    }),
    runs: {
      claim: (parts) =>
        parts.every((part) => !part.kind || part.kind === "text"),
    },
    animate: {
      text: {
        enter: (box, ctx) => lift(box, ctx, false),
        exit: (box, ctx) => lift(box, ctx, true),
        persist(box, ctx) {
          const { x, y } = ctx.delta;
          const frames: Keyframe[] = [
            { transform: `translate(${x}px,${y}px)`, opacity: 1 },
          ];
          if (Math.abs(x) > ctx.line.height * 0.5)
            frames.push({
              transform: `translate(${x * 0.5}px,${y * 0.5 + Math.sign(x) * ctx.state.sign * ctx.line.height * 0.63}px) rotate(${Math.sign(x) * 0.16}rad) scale(.92)`,
              opacity: 1,
            });
          frames.push({ transform: "none", opacity: 1 });
          return [
            ctx.animate(box, frames, {
              duration: ctx.duration,
              easing: ctx.ease,
            }),
          ];
        },
      },
    },
  };
}
