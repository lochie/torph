import React from "react";
import { useClock } from "./clock";

// A blur cut at ~7.5% alpha ends 1.44σ past the edge: a round dilation, where feMorphology's is square.
const SPREAD = 1.44;

/** Round dilation by `radius`: a blur, cut where it has spread that far, steeply enough for a hard edge. */
const grow = (radius: number, result: string) => {
  const sigma = radius / SPREAD;
  const slope = sigma * 10; // the blur's gradient at the cut is ~0.14/σ per px: an edge under a pixel wide
  return (
    <>
      <feGaussianBlur in="SourceAlpha" stdDeviation={sigma} />
      <feComponentTransfer result={result}>
        <feFuncA type="linear" slope={slope} intercept={0.5 - slope * 0.075} />
      </feComponentTransfer>
    </>
  );
};

export type Ink = { fill: string; rim: string; shadow: string };

/**
 * Sticker lettering: a rim and an extrusion drawn around the whole word at once. A filter
 * rather than text-stroke, which torph's letter boxes would each draw over their neighbour.
 */
export const Pop = ({
  ink,
  rim = 14,
  depth = 16,
  children,
}: {
  ink: Ink;
  /** Design units. */
  rim?: number;
  depth?: number;
  children: React.ReactNode;
}) => {
  const { unit } = useClock();
  const id = `pop${React.useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const r = rim * unit;
  const d = depth * unit;
  return (
    <span
      style={{ position: "relative", color: ink.fill, filter: `url(#${id})` }}
    >
      <svg width="0" height="0" style={{ position: "absolute" }} aria-hidden>
        <filter
          id={id}
          x="-50%"
          y="-50%"
          width="200%"
          height="200%"
          colorInterpolationFilters="sRGB"
        >
          {grow(r, "fat")}
          <feFlood floodColor={ink.rim} />
          <feComposite in2="fat" operator="in" result="rim" />
          {grow(r * 1.6, "fatter")}
          <feOffset in="fatter" dx={d * 0.35} dy={d} result="drop" />
          <feFlood floodColor={ink.shadow} />
          <feComposite in2="drop" operator="in" result="shadow" />
          <feMerge>
            <feMergeNode in="shadow" />
            <feMergeNode in="rim" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </svg>
      {children}
    </span>
  );
};
