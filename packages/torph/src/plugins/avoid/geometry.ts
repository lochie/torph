export type Point = { x: number; y: number };
export type Rect = Point & { width: number; height: number };
/** Top-left positions at evenly spaced offsets, on one shared progress clock. */
export type Route = { width: number; height: number; points: readonly Point[] };
export type Hits = { letters: number; objects: number };

// Intersect the open time intervals on both axes. Contact alone is safe.
function crosses(a: Route, b: Route) {
  for (let i = 1; i < a.points.length; i++) {
    let first = 0,
      last = 1;
    for (const axis of ["x", "y"] as const) {
      const size = axis === "x" ? "width" : "height";
      const start =
        a.points[i - 1]![axis] - (b.points[i - 1] ?? b.points[0]!)[axis];
      const end = a.points[i]![axis] - (b.points[i] ?? b.points[0]!)[axis];
      if (start === end) {
        if (start <= -a[size] || start >= b[size]) {
          last = 0;
          break;
        }
        continue;
      }
      const t1 = (-a[size] - start) / (end - start);
      const t2 = (b[size] - start) / (end - start);
      first = Math.max(first, Math.min(t1, t2));
      last = Math.min(last, Math.max(t1, t2));
      if (first >= last) break;
    }
    if (first < last) return true;
  }
  return false;
}

/** Count each colliding pair once, including crossings between keyframes. */
export function detectCollisions(
  routes: readonly Route[],
  obstacles: readonly Rect[] = [],
  involved?: Set<Route>,
): Hits {
  const count = routes[0]?.points.length;
  const boxes: {
    route: Route;
    fixed: boolean;
    left: number;
    right: number;
    top: number;
    bottom: number;
  }[] = [];
  function add(route: Route, fixed: boolean) {
    const { width, height, points } = route;
    if (!fixed && (points.length !== count || points.length < 2))
      throw new RangeError(
        "Routes need the same number of positions (at least two)",
      );
    if (
      !Number.isFinite(width) ||
      !Number.isFinite(height) ||
      width < 0 ||
      height < 0
    )
      throw new RangeError("Invalid box size");
    if (!width || !height) return;
    let left = Infinity,
      top = Infinity,
      right = -Infinity,
      bottom = -Infinity;
    for (const { x, y } of points) {
      if (!Number.isFinite(x) || !Number.isFinite(y))
        throw new RangeError("Invalid position");
      left = Math.min(left, x);
      top = Math.min(top, y);
      right = Math.max(right, x + width);
      bottom = Math.max(bottom, y + height);
    }
    boxes.push({ route, fixed, left, top, right, bottom });
  }
  for (const r of routes) add(r, false);
  for (const o of obstacles)
    add({ width: o.width, height: o.height, points: [o] }, true);
  boxes.sort((a, b) => a.left - b.left);
  let letters = 0,
    objects = 0;
  for (let i = 0; i < boxes.length; i++) {
    const a = boxes[i]!;
    for (let j = i + 1; j < boxes.length; j++) {
      const b = boxes[j]!;
      if (b.left >= a.right) break;
      if ((a.fixed && b.fixed) || b.top >= a.bottom || a.top >= b.bottom)
        continue;
      if (!crosses(a.fixed ? b.route : a.route, a.fixed ? a.route : b.route))
        continue;
      if (a.fixed || b.fixed) objects++;
      else letters++;
      if (involved) {
        if (!a.fixed) involved.add(a.route);
        if (!b.fixed) involved.add(b.route);
      }
    }
  }
  return { letters, objects };
}
