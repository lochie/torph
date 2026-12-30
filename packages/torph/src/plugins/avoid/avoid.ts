import { detectCollisions, type Route, type Rect } from "./geometry";

function fits(routes: Route[], bounds: Rect) {
  return routes.every(({ width, height, points }) =>
    points.every(
      (p) =>
        p.x >= bounds.x &&
        p.y >= bounds.y &&
        p.x + width <= bounds.x + bounds.width &&
        p.y + height <= bounds.y + bounds.height,
    ),
  );
}

// Try both directions around the group. A stationary letter stays in place.
export function detour(
  direct: Route[],
  obstacles: Rect[],
  bounds: Rect | undefined,
  gap: number,
  steps: number,
) {
  if (direct.length > 128 || obstacles.length > 64) return;
  let horizontal = 0,
    vertical = 0;
  let left = Infinity,
    top = Infinity,
    right = -Infinity,
    bottom = -Infinity;
  for (const { points, width, height } of direct) {
    const a = points[0]!,
      b = points[1]!;
    horizontal += Math.abs(a.x - b.x);
    vertical += Math.abs(a.y - b.y);
    left = Math.min(left, a.x, b.x);
    top = Math.min(top, a.y, b.y);
    right = Math.max(right, a.x + width, b.x + width);
    bottom = Math.max(bottom, a.y + height, b.y + height);
  }
  const sideways = horizontal >= vertical;
  let low = sideways ? top : left,
    high = sideways ? bottom : right;
  for (const o of obstacles) {
    if (
      o.x >= right ||
      o.y >= bottom ||
      o.x + o.width <= left ||
      o.y + o.height <= top
    )
      continue;
    low = Math.min(low, sideways ? o.y : o.x);
    high = Math.max(high, sideways ? o.y + o.height : o.x + o.width);
  }
  const offsets = Array.from({ length: steps + 1 }, (_, i) => {
    const t = i / steps;
    const turn = Math.min(1, Math.max(0, (t - 0.125) / 0.75));
    const rise = Math.min(1, Math.min(t, 1 - t) * 4);
    return {
      travel: turn * turn * (3 - 2 * turn),
      lift: rise * rise * (3 - 2 * rise),
    };
  });
  for (const reverse of [false, true]) {
    const routes = direct.map(({ points, width, height }) => {
      const a = points[0]!,
        b = points[1]!;
      const delta = sideways ? b.x - a.x : b.y - a.y;
      const lane =
        delta > 0 !== reverse
          ? low - gap - (sideways ? height : width)
          : high + gap;
      const curve = offsets.map(({ travel, lift }) => {
        if (a.x === b.x && a.y === b.y) return a;
        const x = a.x + (b.x - a.x) * travel,
          y = a.y + (b.y - a.y) * travel;
        return sideways
          ? { x, y: y + (lane - y) * lift }
          : { x: x + (lane - x) * lift, y };
      });
      return { points: curve, width, height };
    });
    if (bounds && !fits(routes, bounds)) continue;
    const hits = detectCollisions(routes, obstacles);
    if (!hits.letters && !hits.objects) return routes;
  }
}
