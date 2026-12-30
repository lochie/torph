import { detour } from "./avoid";
import { classic } from "../../lib/text-morph/plugins";
import type { TorphPlugin } from "../../lib/text-morph/plugin";
import { independentLetters } from "../letters";
import { detectCollisions, type Hits, type Rect, type Route } from "./geometry";

export type { Rect } from "./geometry";

export type CollisionReport = Hits & {
  mode: "direct" | "detour" | "fade";
  initial: Hits;
};

export type AvoidOptions = {
  /** Highlight letters that would collide on a direct path. */
  debug?: boolean;
  /** Detect keeps the original crossings visible for comparison. */
  mode?: "avoid" | "detect";
  /** Elements are measured once per transition. Rectangles use local coordinates. */
  obstacles?: readonly (Element | Rect)[];
  onReport?: (report: CollisionReport) => void;
  bounds?: Element | Rect;
  /** Extra space between a lane and the outermost box, in CSS pixels. */
  gap?: number;
  steps?: 8 | 16 | 24;
};

type Plan = {
  bounds?: Rect;
  obstacles: Rect[];
  frames: Map<HTMLElement, Keyframe[]>;
};

function measure(root: HTMLElement, obstacles: readonly (Element | Rect)[]) {
  let origin: DOMRect | undefined;
  return obstacles.map((o) => {
    if (!("getBoundingClientRect" in o)) return o;
    const rect = o.getBoundingClientRect();
    if (root.hasAttribute("torph-shared")) return rect;
    origin ??= root.getBoundingClientRect();
    return {
      x: rect.x - origin.x,
      y: rect.y - origin.y,
      width: rect.width,
      height: rect.height,
    };
  });
}

export function avoid(options: AvoidOptions = {}): TorphPlugin<Plan> {
  const reroute = options.mode !== "detect";
  const debug = !!options.debug;
  const gap = Number.isFinite(options.gap) ? Math.max(0, options.gap!) : 8;
  const steps =
    options.steps === 8 || options.steps === 24 ? options.steps : 16;
  return {
    ...classic(),
    ...independentLetters,
    name: "avoid",
    key: [gap, steps, reroute, debug].join(":"),
    read(root) {
      return {
        obstacles: measure(root, options.obstacles ?? []).filter(
          (r) => r.width > 0 && r.height > 0,
        ),
        bounds: options.bounds ? measure(root, [options.bounds])[0] : undefined,
        frames: new Map(),
      };
    },
    plan(paths, { state, line, include }) {
      const letters = paths.filter(
        (p) => p.kind === "text" && p.width > 0 && p.box.textContent?.trim(),
      );
      const direct: Route[] = letters.map(({ from, to, width }) => ({
        points: [from, to],
        // Adjacent graphemes can differ by one layout subpixel after rounding.
        width: Math.max(0, width - 0.05),
        height: Math.max(
          "height" in from ? Number(from.height) : line.height,
          "height" in to ? Number(to.height) : line.height,
        ),
      }));
      const involved = debug ? new Set<Route>() : undefined;
      const hits = detectCollisions(direct, state.obstacles, involved);
      const blocked = reroute && !!(hits.letters || hits.objects);
      const routes = blocked
        ? detour(direct, state.obstacles, state.bounds, gap, steps)
        : direct;
      options.onReport?.({
        initial: hits,
        mode: !routes ? "fade" : blocked ? "detour" : "direct",
        ...(routes === direct ? hits : { letters: 0, objects: 0 }),
      });
      (routes ?? direct).forEach(({ points }, i) => {
        const end = points.at(-1)!;
        const box = letters[i]!.box;
        const mark = involved?.has(direct[i]!);
        const still = points[0]!.x === end.x && points[0]!.y === end.y;
        if (still && !mark) return;
        if (still) include(box);
        const frames: Keyframe[] = points.map((p) => ({
          transform: `translate(${p.x - end.x}px,${p.y - end.y}px)`,
        }));
        if (mark) {
          const color = !routes ? "#f5b942" : blocked ? "#1cb786" : "#f05b61";
          for (const frame of frames) frame.outline = "1px solid " + color;
        }
        // Jump between endpoints only while invisible if no candidate passed validation.
        state.frames.set(
          box,
          routes || still
            ? frames
            : [
                { ...frames[0], opacity: 1 },
                { ...frames[0], opacity: 0, offset: 0.5 },
                { ...frames.at(-1), opacity: 0, offset: 0.5 },
                { ...frames.at(-1), opacity: 1 },
              ],
        );
      });
    },
    animate: {
      text: {
        persist(box, { animate, duration, ease, state }) {
          const frames = state.frames.get(box);
          if (!frames) return;
          return [
            animate(box, frames, { duration, easing: ease, fill: "backwards" }),
          ];
        },
      },
    },
  };
}
