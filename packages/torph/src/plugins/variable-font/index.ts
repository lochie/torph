import { classic } from "../../lib/text-morph/plugins";
import type { MotionContext, TorphPlugin } from "../../lib/text-morph/plugin";
import { parseEasing } from "../../lib/utils/easing";

export type VariableFontOptions = {
  variant?: "pulse" | "stretch" | "momentum" | "italic" | "wave";
  /** Initial values for retained glyphs when the resting style changes with the text. */
  from?: Record<string, number>;
  /** Peak values for custom axes declared in the resting font-variation-settings. */
  axes?: Record<string, number>;
  /** Peak values in the font's wght, wdth and slnt units. */
  weight?: number;
  width?: number;
  slant?: number;
  /** How much of each axis change to apply, from 0 to 1. */
  strength?: number;
};

type State = {
  weight: number;
  width: number;
  slant: number;
  extra: Map<string, number>;
  interrupted: WeakMap<HTMLElement, string>;
  root: HTMLElement;
  length?: number;
  offsets?: number[];
};

function read(root: HTMLElement, style: CSSStyleDeclaration): State {
  const axes = new Map<string, number>();
  for (const [, tag, value] of style.fontVariationSettings.matchAll(
    /"([^"]{4})"\s+([-+.\deE]+)/g,
  ))
    axes.set(tag!, Number(value));
  const take = (key: string, fallback: number) => {
    const value = axes.get(key);
    axes.delete(key);
    return value ?? fallback;
  };
  const weight = take("wght", parseFloat(style.fontWeight) || 400);
  const width = take("wdth", parseFloat(style.fontStretch) || 100);
  const slant = take(
    "slnt",
    style.fontStyle.startsWith("oblique")
      ? -(parseFloat(style.fontStyle.slice(8)) || 14)
      : 0,
  );
  const interrupted = new WeakMap<HTMLElement, string>();
  // Capture before the engine cancels the previous motion and measures the next layout.
  const resting = style.fontVariationSettings;
  for (const item of root.querySelectorAll<HTMLElement>("[torph-item]")) {
    const settings = getComputedStyle(item).fontVariationSettings;
    if (settings && settings !== "normal" && settings !== resting)
      interrupted.set(item, settings);
  }
  return { weight, width, slant, extra: axes, interrupted, root };
}

function offsets(ease: string) {
  const curve = parseEasing(ease);
  const stops = [0, 0.14, 0.32, 0.52, 0.74, 1];
  if (!curve) return stops;
  // Offsets live in eased time. A fast ease-out would otherwise hide the crest in the first few frames.
  const positions = stops.map(curve);
  return positions.every((v, i) => !i || v > positions[i - 1]!) &&
    positions[0] === 0 &&
    positions.at(-1) === 1
    ? positions
    : stops;
}

/** Decorate the existing flight without taking over its transform. */
export function variableFont({
  variant = "pulse",
  weight = 950,
  width = 151,
  slant = -10,
  strength = 1,
  axes: custom = {},
  from: initial = {},
}: VariableFontOptions = {}): TorphPlugin<State> {
  const targets = new Map(
    Object.entries(custom).filter(
      ([tag, value]) => /^[a-zA-Z0-9 ]{4}$/.test(tag) && Number.isFinite(value),
    ),
  );
  const start = new Map(
    Object.entries(initial).filter(([, value]) => Number.isFinite(value)),
  );
  const amount = Number.isFinite(strength)
    ? Math.min(1, Math.max(0, strength))
    : 1;
  const peakWeight = Number.isFinite(weight) ? weight : 950;
  const peakWidth = Number.isFinite(width) ? width : 151;
  const peakSlant = Number.isFinite(slant) ? slant : -10;

  function shape(
    box: HTMLElement,
    ctx: MotionContext<State>,
    entering = false,
  ) {
    if (!amount || !box.textContent?.trim()) return;
    const { state, duration, ease, delta, from, line, animate } = ctx;
    const times = (state.offsets ??= offsets(ease));
    const mix = (base: number, peak: number, t: number) =>
      base + (peak - base) * t * amount;
    function axes(
      w = state.weight,
      d = state.width,
      s = state.slant,
      intensity = 0,
      source = false,
    ) {
      let value = `"wght" ${w}, "wdth" ${d}, "slnt" ${s}`;
      for (const [tag, base] of state.extra) {
        const peak = targets.get(tag) ?? base;
        const next = source
          ? (start.get(tag) ?? base)
          : mix(base, peak, intensity);
        value += `, "${tag}" ${next}`;
      }
      return value;
    }
    const rest = axes();
    // Keep the destination axis list and order so the browser can interpolate each value.
    const first =
      !entering && start.size
        ? axes(start.get("wght"), start.get("wdth"), start.get("slnt"), 0, true)
        : rest;
    let poses: string[];
    if (variant === "pulse") {
      const light = axes(mix(state.weight, 100, 1));
      const heavy = axes(
        mix(state.weight, peakWeight, 1),
        state.width,
        state.slant,
        1,
      );
      poses = [rest, light, heavy, heavy, light, rest];
    } else if (variant === "stretch") {
      const narrow = axes(state.weight, mix(state.width, 25, 1));
      const wide = axes(
        state.weight,
        mix(state.width, peakWidth, 1),
        state.slant,
        1,
      );
      poses = [rest, narrow, wide, wide, narrow, rest];
    } else if (variant === "italic" || variant === "wave") {
      const lean = mix(state.slant, peakSlant, 1);
      const pen = axes(
        mix(state.weight, 250, 1),
        mix(state.width, 75, 1),
        lean,
        1,
      );
      const ink = axes(
        mix(state.weight, peakWeight, 1),
        mix(state.width, peakWidth, 1),
        lean,
        1,
      );
      poses =
        variant === "italic"
          ? [rest, pen, pen, ink, axes(mix(state.weight, peakWeight, 1)), rest]
          : [
              rest,
              axes(mix(state.weight, 120, 1), mix(state.width, 40, 1)),
              ink,
              pen,
              rest,
              rest,
            ];
    } else {
      const distance = Math.hypot(
        delta.x + (from?.tx ?? 0),
        delta.y + (from?.ty ?? 0),
      );
      const speed =
        (distance * 400) / (Math.max(1, line.height) * Math.max(1, duration));
      const energy = entering ? 1 : Math.min(1, Math.sqrt(speed));
      const lean = mix(state.slant, peakSlant, energy);
      const heavy = mix(state.weight, peakWeight, energy);
      const wide = mix(state.width, peakWidth, energy);
      const launch = axes(
        mix(state.weight, 110, energy),
        mix(state.width, 25, energy),
        lean,
        energy,
      );
      const coast = axes(heavy, wide, lean, energy);
      poses = [
        rest,
        launch,
        coast,
        coast,
        axes(heavy, mix(state.width, 55, energy)),
        rest,
      ];
    }
    // Move the crest along the line without extending the flight or delaying its start.
    state.length ??= state.root.querySelectorAll(
      "[torph-item]:not([torph-exiting])",
    ).length;
    const phase =
      variant === "momentum"
        ? 0
        : Math.min(
            1,
            ctx.index /
              Math.max(
                1,
                (entering ? ctx.arriving : state.length - ctx.arriving) - 1,
              ),
          );
    const sweep =
      variant === "wave" ? 0.92 : variant === "italic" ? 0.78 : 0.55;
    const frames = poses.map((pose, i) => {
      const time = times[i]!;
      return {
        offset: i === 0 ? 0 : time + phase * sweep * (1 - time),
        fontVariationSettings:
          i === 0 ? (state.interrupted.get(box) ?? first) : pose,
      };
    });
    return [
      animate(box, frames, { duration, easing: ease, fill: "backwards" }),
    ];
  }
  return {
    ...classic(),
    name: "variable-font",
    key: [
      variant,
      peakWeight,
      peakWidth,
      peakSlant,
      amount,
      ...targets,
      "from",
      ...start,
    ].join(":"),
    letters: true,
    read,
    decorate: {
      text: { enter: (box, ctx) => shape(box, ctx, true), persist: shape },
    },
  };
}
