import type { MotionContext, TorphPlugin } from "../../lib/text-morph/plugin";
import { ghost, temporary } from "../ghost";

export type AshOptions = {
  /** Diffusion multiplier, clamped to 0–2. */
  strength?: number;
  /** Optional tint for the fine particles above the departing strokes. */
  shine?: string;
};
type State = { radius: number; wind: number; toRTL: boolean; joined: boolean };
const rtl =
  /[\p{Script=Arabic}\p{Script=Hebrew}\p{Script=Syriac}\p{Script=Thaana}\p{Script=Nko}\p{Script=Adlam}]/u;

// Paint one grain layer inside the old glyph and carry it upwards as a unit.
function plume(
  box: HTMLElement,
  ctx: MotionContext<State>,
  opacity: number,
  shine: string,
) {
  const copy = ghost(box);
  const { state, duration, index } = ctx;
  const gust = Math.sin(index * 3.76 + state.wind);
  const drift = state.wind * (0.24 + 0.16 * gust);
  const delay = 0.036 * (index % 4);
  const grain = (x: number, y: number, r: number, size: number) =>
    `radial-gradient(circle at ${x}% ${y}%,${shine} ${r}em,transparent ${r + 0.008}em) 0 0/${size}em ${size * 1.27}em`;
  copy.style.background = [
    grain(12, 26, 0.011, 0.097),
    grain(78, 39, 0.014, 0.15),
    grain(39, 81, 0.008, 0.072),
    `radial-gradient(ellipse 40% 43% at ${49 + gust * 16}% 40%,color-mix(in srgb,currentColor 54%,transparent),transparent)`,
    `radial-gradient(ellipse 66% 21% at 50% 56%,color-mix(in srgb,currentColor 63%,transparent),transparent)`,
  ].join(",");
  copy.style.backgroundClip = "text,text,text,border-box,border-box";
  copy.style.setProperty("-webkit-text-fill-color", "transparent");
  copy.style.textShadow = "none";
  const lift = copy.animate(
    [
      { transform: "none", opacity: 0 },
      {
        transform: `translate(${drift * 0.14}em,-.035em) scale(1.04,.98)`,
        opacity: 0.43 * opacity,
        offset: 0.24,
      },
      {
        transform: `translate(${drift * 0.42}em,${-0.15 + 0.08 * gust}em) skewX(${-state.wind * 23}deg) scale(1.48,1.2)`,
        opacity: 0.58 * opacity,
        offset: 0.44,
      },
      {
        transform: `translate(${drift * 0.57}em,${-0.42 + 0.16 * gust}em) rotate(${gust * 21}deg) scale(1.17,1.55)`,
        opacity: 0.22 * opacity,
        offset: 0.68,
      },
      {
        transform: `translate(${drift}em,-.72em) skewX(${state.wind * 18}deg) scale(1.55,1.63)`,
        opacity: 0,
      },
    ],
    { duration: duration * (1 - delay), delay: duration * delay, fill: "both" },
  );
  temporary(copy, ctx.signal, [lift]);
  return lift;
}

/** Let adjacent strokes diffuse into one another and lift a little ash from the old text. */
export function ash({
  strength = 1,
  shine,
}: AshOptions = {}): TorphPlugin<State> {
  const amount = Number.isFinite(strength)
    ? Math.max(0, Math.min(2, strength))
    : 1;
  return {
    name: "ash",
    key: amount + ":" + (shine ?? ""),
    // An atomic line preserves cursive joins and nested directional runs such as Arabic with prices.
    whole(value, { previous, id }) {
      if (!rtl.test(value)) return null;
      return value
        .split(/(\n)/)
        .filter(Boolean)
        .map((string, i) => ({
          id: previous[i]?.string === string ? previous[i].id : id(),
          string,
        }));
    },
    prepare(root, state) {
      if (!state.toRTL) return;
      // Preserve source order until Torph has measured and detached the outgoing letters.
      const was = root.style.direction;
      if (was === "ltr") return;
      root.style.direction = "ltr";
      queueMicrotask(() => {
        if (root.style.direction === "ltr") root.style.direction = was;
      });
    },
    letters: true,
    runs: {
      claim: (parts) =>
        parts.every((part) => !part.kind || part.kind === "text"),
    },
    read(_root, style, { from, to }) {
      const joined = rtl.test(from) || rtl.test(to);
      const size = parseFloat(style.fontSize) || 16;
      return {
        joined,
        wind: Math.random() < 0.5 ? -1 : 1,
        toRTL:
          !!from &&
          !rtl.test(from) &&
          rtl.test(to) &&
          style.direction === "ltr",
        radius:
          (style.filter && style.filter !== "none") ||
          Math.max(from.length, to.length) > 80
            ? 0
            : Math.min(8, size * (joined ? 0.044 : 0.083) * amount),
      };
    },
    animate: {
      text: {
        enter(box, ctx) {
          const { duration, delta, index, state, ease, arriving } = ctx;
          if (state.joined) box.dir = "auto";
          if (!duration || !box.textContent?.trim()) return [];
          const delay = ctx.leaving
            ? 0.12 + (0.14 * index) / Math.max(1, arriving - 1)
            : 0;
          const x = state.joined ? 0 : state.wind * 0.17;
          const motion = ctx.animate(
            box,
            [
              {
                opacity: 0,
                ...(state.radius ? { filter: `blur(${state.radius}px)` } : {}),
                transform: `translate(${delta.x}px,${delta.y}px) translate(${-x}em,.04em) scale(1.22,.71)`,
              },
              {
                opacity: 0.78,
                ...(state.radius
                  ? { filter: `blur(${state.radius * 0.36}px)` }
                  : {}),
                transform: `translate(${-x * 0.32}em,.025em) scale(1.07,.95)`,
                offset: 0.35,
                easing: ease,
              },
              {
                opacity: 1,
                ...(state.radius ? { filter: "blur(0px)" } : {}),
                transform: "none",
              },
            ],
            {
              delay: duration * delay,
              duration: duration * (1 - delay),
              fill: "backwards",
            },
          );
          return [motion];
        },
        exit(box, ctx) {
          const { duration, index, leaving, state, signal, delta } = ctx;
          const opacity = Number(box.style.opacity || 1);
          if (!opacity || !duration || !box.textContent?.trim()) return [];
          if (state.joined) box.dir = "auto";
          const x = state.joined ? 0 : state.wind * 0.16;
          const delay = (0.14 * index) / Math.max(1, leaving - 1);
          const rise = ctx.animate(
            box,
            [
              {
                opacity,
                ...(state.radius ? { filter: "blur(0px)" } : {}),
                transform: box.style.transform || "none",
              },
              {
                opacity: 0.72 * opacity,
                ...(state.radius
                  ? { filter: `blur(${state.radius * 0.44}px)` }
                  : {}),
                transform: `translate(${x * 0.34}em,-.015em) scale(1.1,.94)`,
                offset: 0.41,
              },
              {
                opacity: 0,
                ...(state.radius ? { filter: `blur(${state.radius}px)` } : {}),
                transform: `translate(${delta.x}px,${delta.y}px) translate(${x}em,-.12em) scale(1.22,.81)`,
              },
            ],
            {
              delay: duration * delay,
              duration: duration * 0.55,
              fill: "both",
            },
          );
          const motion = [rise];
          if (state.radius && !state.joined && index < 16 && opacity > 0.15)
            motion.push(plume(box, ctx, opacity, shine ?? "currentColor"));
          const cancel = () => rise.cancel();
          const release = () => signal.removeEventListener("abort", cancel);
          signal.addEventListener("abort", cancel, { once: true });
          rise.finished.then(release, release);
          return motion;
        },
      },
    },
  };
}
