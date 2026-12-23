import type { MotionContext, TorphPlugin } from "../../lib/text-morph/plugin";
import { ghost, temporary } from "../ghost";

export type StencilOptions = {
  direction?: "right" | "left" | "random";
  color?: string;
};
type State = {
  slope: number;
  vertical: boolean;
  order: number;
  spread: number;
  angle: number;
};

// Slanted bridges keep the counters attached until the last pass of paint.
function mask({ vertical, slope, spread }: State, index: number) {
  const shift = Math.sin(index * 2) * 4;
  const a = 50 - spread + shift,
    b = 50 + spread + shift;
  const point = (x: number, y: number) => {
    const v = y + (x - 50) * slope;
    return vertical ? `${v}% ${x}%` : `${x}% ${v}%`;
  };
  return (gap: number) => {
    const band = (y: number) => [
      point(145, y - gap),
      point(-45, y - gap),
      point(-45, y + gap),
      point(145, y + gap),
    ];
    return (
      "polygon(" +
      [
        point(-45, -60),
        point(145, -60),
        ...band(a),
        ...band(b),
        point(145, 160),
        point(-45, 160),
      ].join(",") +
      ")"
    );
  };
}

export function stencil({
  direction = "random",
  color = "currentColor",
}: StencilOptions = {}): TorphPlugin<State> {
  const last = new WeakMap<HTMLElement, number>();
  function print(box: HTMLElement, ctx: MotionContext<State>, exit: boolean) {
    if (!box.textContent?.trim() || !ctx.duration) return [];
    if (exit && box.style.opacity === "0") return [];
    const { state, index } = ctx;
    const n = exit ? ctx.leaving : ctx.arriving;
    const u = n <= 1 ? 0 : index / (n - 1);
    const at =
      n <= 1
        ? 0
        : [u, 1 - u, Math.abs(2 * u - 1), 1 - Math.abs(2 * u - 1)][
            state.order
          ]!;
    const swap =
      ctx.leaving && ctx.arriving && (ctx.replaces || ctx.replacedBy);
    const timing = {
      delay: ctx.duration * (0.32 * at + (swap && !exit ? 0.11 : 0)),
      duration: ctx.duration * (swap ? (exit ? 0.25 : 0.57) : 0.68),
      fill: exit ? "both" : "backwards",
    } as const;
    const cut = mask(state, index);
    const opacity = Number(box.style.opacity || 1);
    const ink = ctx.animate(
      box,
      exit
        ? [
            { clipPath: cut(0), opacity },
            { clipPath: cut(4), opacity: opacity * 0.86, offset: 0.46 },
            { clipPath: cut(10), opacity: 0 },
          ]
        : [
            { clipPath: cut(7), opacity: 0 },
            { clipPath: cut(5), opacity: 0, offset: 0.31 },
            { clipPath: cut(4), opacity: 1, offset: 0.59 },
            { clipPath: cut(3), opacity: 1, offset: 0.77, easing: ctx.ease },
            { clipPath: cut(0), opacity: 1 },
          ],
      timing,
    );
    if (exit && swap) {
      const cancel = () => ink.cancel();
      const release = () => ctx.signal.removeEventListener("abort", cancel);
      ctx.signal.addEventListener("abort", cancel, { once: true });
      ink.finished.then(release, release);
      return [ink];
    }
    const spray = ghost(box);
    const angle = state.angle + index * 7;
    const dots = (size: number) =>
      `radial-gradient(circle,${color} 35%,transparent 42%) 0 0/${size}em ${size}em`;
    spray.style.background = `linear-gradient(${angle}deg,transparent 8%,${color} 46% 65%,transparent 96%),${dots(0.068)},${dots(0.107)}`;
    spray.style.backgroundClip = "text";
    spray.style.setProperty("-webkit-text-fill-color", "transparent");
    spray.style.zIndex = "1";
    const dx = Math.cos((angle * Math.PI) / 180),
      dy = Math.sin((angle * Math.PI) / 180);
    const pose = (distance: number) =>
      `translate(${dx * distance}em,${dy * distance}em) rotate(${distance * 22}deg) scale(${1 + Math.abs(distance) * 0.44})`;
    const paint = spray.animate(
      [
        { clipPath: cut(8), transform: pose(-0.42), opacity: 0 },
        {
          clipPath: cut(4),
          transform: pose(-0.12),
          opacity: 0.92,
          offset: 0.2,
        },
        { clipPath: cut(3), transform: pose(0), opacity: 1, offset: 0.4 },
        { clipPath: cut(3), transform: pose(0), opacity: 1, offset: 0.5 },
        { clipPath: cut(6), transform: pose(0.09), opacity: 0, offset: 0.72 },
        { clipPath: cut(0), transform: "none", opacity: 0 },
      ],
      { ...timing, fill: "both", direction: exit ? "reverse" : "normal" },
    );
    temporary(spray, ctx.signal, exit ? [paint, ink] : [paint]);
    return [ink, paint];
  }
  return {
    name: "stencil",
    key: direction + ":" + color,
    letters: true,
    runs: {
      claim: (parts) =>
        parts.every((part) => !part.kind || part.kind === "text"),
    },
    read(root) {
      const prev = last.get(root);
      const order =
        direction === "left"
          ? 1
          : direction === "right"
            ? 0
            : prev === undefined
              ? Math.floor(Math.random() * 4)
              : (prev + 1 + Math.floor(Math.random() * 3)) % 4;
      last.set(root, order);
      return {
        order,
        vertical: Math.random() < 0.4,
        slope: (Math.random() - 0.5) * 0.8,
        spread: 10 + Math.random() * 7,
        angle: Math.random() * 360,
      };
    },
    animate: {
      text: {
        enter: (box, ctx) => print(box, ctx, false),
        exit: (box, ctx) => print(box, ctx, true),
      },
    },
  };
}
