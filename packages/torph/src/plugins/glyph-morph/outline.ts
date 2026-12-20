type Point = [number, number];
export type Outline = Point[][];
export const samples = 192;
const anchorRadius = 0.024;
export const svg = "http://www.w3.org/2000/svg";

// Sample only on first use, outside the animation loop. Each path is one closed contour.
export function sample(
  paths: readonly string[],
  doc: Document,
): Outline | null {
  if (!paths.length) return null;
  const path = doc.createElementNS(svg, "path");
  if (!path.getTotalLength) return null;
  const result: Outline = [];
  for (const d of paths) {
    if (!/^[Mm][^Mm]+[zZ]$/.test(d.trim())) return null;
    path.setAttribute("d", d);
    const length = path.getTotalLength();
    if (!(length > 0) || !Number.isFinite(length)) return null;
    const points: Point[] = [];
    for (let i = 0; i < samples; i++) {
      const { x, y } = path.getPointAtLength((i * length) / samples);
      points.push([x, y]);
    }
    result.push(corners(points, length / samples));
  }
  return result;
}

// A sample interval that cuts a corner is shorter than its arc. Recover the tip from both tangents.
function corners(points: Point[], step: number) {
  const ring = points.slice();
  const n = points.length;
  for (let i = 0; i < n; i++) {
    const a = points[i]!,
      b = points[(i + 1) % n]!;
    if (distance(a, b) > step * step * 0.98) continue;
    const prev = points[(i + n - 1) % n]!,
      next = points[(i + 2) % n]!;
    const x = a[0] - prev[0],
      y = a[1] - prev[1],
      u = next[0] - b[0],
      v = next[1] - b[1];
    const det = x * v - y * u;
    if (Math.abs(det) < 0.2 * step * step) continue;
    const t = ((b[0] - a[0]) * v - (b[1] - a[1]) * u) / det;
    if (t > 0 && t < 1)
      ring[t < 0.5 ? i : (i + 1) % n] = [a[0] + x * t, a[1] + y * t];
  }
  return ring;
}

function collapse(ring: Point[]) {
  const centre: Point = [0, 0];
  for (const [x, y] of ring) {
    centre[0] += x / ring.length;
    centre[1] += y / ring.length;
  }
  return ring.map(() => centre);
}

// A path can begin anywhere and wind either way. Minimise travel across the entire ring.
function align(a: Point[], b: Point[]) {
  let cost = Infinity,
    start = 0,
    step = 1;
  const n = a.length;
  for (const direction of [1, -1]) {
    for (let offset = 0; offset < n; offset++) {
      let total = 0;
      for (let i = 0; i < n; i++) {
        const [x, y] = a[i]!;
        const [u, v] = b[(offset + direction * i + n) % n]!;
        total += (x - u) ** 2 + (y - v) ** 2;
        if (total >= cost) break;
      }
      if (total < cost) {
        cost = total;
        start = offset;
        step = direction;
      }
    }
  }
  return a.map((_, i) => b[(start + step * i + n) % n]!);
}

function distance([x, y]: Point, [u, v]: Point) {
  return (x - u) ** 2 + (y - v) ** 2;
}

export function at(points: Point[], index: number): Point {
  const i = Math.floor(index);
  const a = points[i % points.length]!;
  const t = index - i;
  if (!t) return a;
  const b = points[(i + 1) % points.length]!;
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
}

// Match nearby contour points in order. Extra perimeter stretches only the span between anchors.
function anchored(a: Point[], b: Point[], tolerance: number) {
  const n = a.length;
  const limit = tolerance * tolerance;
  let origin = 0,
    shift = 0,
    min = limit;
  // A new stroke can shift even the closest points out of step.
  for (let delta = -Math.ceil(n / 5); delta <= Math.ceil(n / 5); delta++) {
    for (let i = 0; i < n; i++) {
      const d =
        distance(a[i]!, b[(i + delta + n) % n]!) + limit * (delta / n) ** 2;
      if (d < min) {
        min = d;
        origin = i;
        shift = delta;
      }
    }
  }
  if (min === limit) return { start: a, end: b };
  const aligned = b;
  if (shift) b = b.map((_, i) => b[(i + shift + n) % n]!);
  const costs = new Float32Array(n * n);
  for (let i = 1; i < n; i++) {
    const p = a[(origin + i) % n]!;
    for (let j = 1; j < n; j++) {
      const k = i * n + j;
      const d = distance(p, b[(origin + j) % n]!);
      costs[k] = Math.max(
        costs[k - n]!,
        costs[k - 1]!,
        costs[k - n - 1]! + 1 - d / limit,
      );
    }
  }
  let i = n - 1,
    j = n - 1;
  const pins: Point[] = [[n, n]];
  while (i > 0 && j > 0) {
    const k = i * n + j;
    if (costs[k] === costs[k - n]) i--;
    else if (costs[k] === costs[k - 1]) j--;
    else pins.push([i--, j--]);
  }
  if (pins.length < n / 5) return { start: a, end: aligned };
  const start: Point[] = [],
    end: Point[] = [];
  i = j = 0;
  for (const [u, v] of pins.reverse()) {
    const steps = Math.max(u - i, v - j);
    for (let step = 0; step < steps; step++) {
      start.push(at(a, origin + i + ((u - i) * step) / steps));
      end.push(at(b, origin + j + ((v - j) * step) / steps));
    }
    i = u;
    j = v;
  }
  return { start, end };
}

export function pair(from: Outline, to: Outline, units = 1000) {
  return Array.from({ length: Math.max(from.length, to.length) }, (_, i) => {
    const a = from[i],
      b = to[i];
    if (!a) return { mode: "open", start: collapse(b!), end: b! };
    if (!b) return { mode: "close", start: a, end: collapse(a) };
    const source =
      a.length === b.length
        ? a
        : b.map((_, j) => at(a, (j * a.length) / b.length));
    return {
      mode: "move",
      ...anchored(source, align(source, b), units * anchorRadius),
    };
  });
}

// Fix the grain to the contour, so the same ink pools persist through the rebound.
function ink(start: Point[], end: Point[], units: number, outer?: Point[]) {
  const n = end.length;
  let area = 0;
  for (let i = 0; i < n; i++) {
    const [x, y] = end[i]!,
      [u, v] = end[(i + 1) % n]!;
    area += x * v - y * u;
  }
  let inside = false;
  if (outer) {
    const [x, y] = end[0]!;
    for (let i = 0; i < outer.length; i++) {
      const [u, v] = outer[i]!,
        [a, b] = outer[(i + 1) % outer.length]!;
      if (v > y !== b > y && x < u + ((y - v) * (a - u)) / (b - v))
        inside = !inside;
    }
  }
  const winding = Math.sign(area) * (inside ? -0.6 : 1);
  const reach = units * anchorRadius;
  const points = start.map(([x, y], i) => {
    const [u, v] = end[i]!;
    const dx = u - x,
      dy = v - y;
    const amount = Math.max(
      0,
      Math.min(1, (Math.hypot(dx, dy) - reach) / (units * 0.085)),
    );
    const a = end[(i + n - 2) % n]!,
      b = end[(i + 2) % n]!;
    const nx = b[1] - a[1],
      ny = a[0] - b[0];
    const grain =
      1 +
      0.44 * Math.sin((u * 36 + v * 18) / units) +
      0.24 * Math.sin((v * 67 - u * 32) / units);
    const spread =
      (winding * units * 0.034 * grain * amount) /
      Math.max(1, Math.hypot(nx, ny));
    return { x, y, dx, dy, amount, nx: nx * spread, ny: ny * spread };
  });
  return (t: number) => {
    const wet = t ** 4;
    const swell = Math.sin(Math.PI * wet) * Math.cos(5 * (wet - 0.39));
    const advance = t + 0.65 * t * (1 - t);
    return points.map(({ x, y, dx, dy, amount, nx, ny }): Point => {
      const phase = t + amount * (advance - t);
      return [x + dx * phase + nx * swell, y + dy * phase + ny * swell];
    });
  };
}

export function transition(
  from: Outline,
  to: Outline,
  variant: "morph" | "liquid" | "ink",
  units: number,
) {
  const rings = pair(from, to, units);
  const strokes =
    variant === "ink"
      ? rings.map(({ start, end }, i) =>
          ink(start, end, units, i ? rings[0]!.end : undefined),
        )
      : undefined;
  return (progress: number) =>
    interpolate(rings, progress, variant === "liquid", units, strokes);
}

export function interpolate(
  rings: ReturnType<typeof pair>,
  progress: number,
  liquid = false,
  units = 1000,
  strokes?: ReturnType<typeof ink>[],
): Outline {
  return rings.map(({ start, end, mode }, index) => {
    const t =
      mode === "open"
        ? Math.max(0, 2 * progress - 1)
        : mode === "close"
          ? Math.min(1, 2 * progress)
          : progress;
    if (t === 0) return start;
    if (t === 1) return end;
    if (strokes) return strokes[index]!(t);
    const phase = liquid && mode !== "move" ? 1 - (1 - t) ** 3 : t;
    const crest = liquid ? Math.sin(Math.PI * t) : 0;
    const curve = crest && crest * Math.cos(3.6 * t - 0.85);
    const flow = crest ? t - 0.23 * crest * Math.sin(2 * Math.PI * t) : t;
    const shape = start.map(([x, y], i): Point => {
      const [u, v] = end[i]!;
      const dx = u - x,
        dy = v - y;
      if (!crest || mode !== "move") return [x + dx * phase, y + dy * phase];
      const travel = Math.hypot(dx, dy);
      if (travel <= units * anchorRadius) return [x + dx * t, y + dy * t];
      const bend = curve * Math.min(0.32, (0.067 * units) / travel);
      return [x + dx * flow + dy * bend, y + dy * flow - dx * bend];
    });
    if (!crest || mode !== "move") return shape;
    const step = Math.max(1, Math.round(shape.length / 50));
    // Round the advancing tip without softening stationary corners.
    return shape.map(([x, y], i): Point => {
      const weight =
        crest * Math.min(1, distance(start[i]!, end[i]!) / (units * 0.1) ** 2);
      const a = shape[(i + shape.length - step) % shape.length]!,
        b = shape[(i + step) % shape.length]!;
      return [
        x + (weight * (a[0] + b[0] - 2 * x)) / 3,
        y + (weight * (a[1] + b[1] - 2 * y)) / 3,
      ];
    });
  });
}

export function pathData(shape: Outline) {
  return shape
    .map(
      (ring) =>
        "M" +
        ring.map(([x, y]) => Math.round(x) + " " + Math.round(y)).join("L") +
        "Z",
    )
    .join("");
}
