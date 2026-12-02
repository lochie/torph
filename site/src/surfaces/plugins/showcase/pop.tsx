import React from "react";
import { useClock } from "./clock";

export type Ink = { fill: string; rim: string; shadow: string };

const STACK: React.CSSProperties = { gridArea: "1 / 1" };

/**
 * Sticker lettering: the word drawn three times, stacked: an extrusion, a rim, then the fill.
 * Each letter's stroke only ever overlaps its neighbour's on its own layer, under every fill,
 * and nothing is filtered, so the morph stays on the compositor: an SVG filter here re-ran
 * every frame and halved Safari's frame rate.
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
  const r = rim * unit;
  const d = depth * unit;
  const behind = (color: string, width: number, offset?: string) => (
    <span
      aria-hidden
      style={{
        ...STACK,
        color,
        WebkitTextStroke: `${width}px ${color}`,
        strokeLinejoin: "round",
        translate: offset,
      }}
    >
      {children}
    </span>
  );
  return (
    <span style={{ display: "inline-grid" }}>
      {behind(ink.shadow, r * 3.2, `${d * 0.35}px ${d}px`)}
      {behind(ink.rim, r * 2)}
      <span style={{ ...STACK, color: ink.fill }}>{children}</span>
    </span>
  );
};
