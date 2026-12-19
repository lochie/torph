import type { Travel } from "../../lib/text-morph/plugin";

type Pose = { x: number; y: number; turn: number; scale: number };
export type Route = { path: Travel; poses: Pose[] };
export const steps = 40;
const smooth = (t: number) => {
  const x = Math.max(0, Math.min(1, t));
  return x * x * (3 - 2 * x);
};

function randomSource(seed: number) {
  let n = seed >>> 0;
  return () => {
    n = (Math.imul(n, 1664525) + 1013904223) >>> 0;
    return n / 4294967296;
  };
}

const centre = (p: Travel) => p.from.x + p.width / 2;

// In destination order, letters can share a lane only if their starting order also agrees.
function lanes(paths: Travel[], random: () => number) {
  const rows: Travel[][] = [];
  for (const path of paths.sort((a, b) => a.to.x - b.to.x)) {
    let best: Travel[] | undefined;
    for (const row of rows) {
      const last = centre(row.at(-1)!);
      if (last < centre(path) && (!best || last > centre(best.at(-1)!)))
        best = row;
    }
    if (best) best.push(path);
    else rows.push([path]);
  }
  for (let i = rows.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [rows[i], rows[j]] = [rows[j]!, rows[i]!];
  }
  return rows;
}

// The smallest absolute distance on a linear segment, including a change of side between frames.
const gap = (a: number, b: number) =>
  a * b <= 0 ? 0 : Math.min(Math.abs(a), Math.abs(b));

function separate(routes: Route[], height: number) {
  for (let i = 0; i < routes.length; i++) {
    const a = routes[i]!;
    for (let j = 0; j < i; j++) {
      const b = routes[j]!;
      const width = (a.path.width + b.path.width) / 2;
      for (let k = 1; k <= steps; k++) {
        const a0 = a.poses[k - 1]!,
          a1 = a.poses[k]!;
        const b0 = b.poses[k - 1]!,
          b1 = b.poses[k]!;
        const dx = gap(a0.x - b0.x, a1.x - b1.x);
        if (dx > width + height * 0.3) continue;
        const dy = gap(a0.y - b0.y, a1.y - b1.y);
        // Bound both rotated boxes over the entire interval, before applying their scales.
        const tiltA =
          (Math.max(Math.abs(a0.turn), Math.abs(a1.turn)) * Math.PI) / 180;
        const tiltB =
          (Math.max(Math.abs(b0.turn), Math.abs(b1.turn)) * Math.PI) / 180;
        // Leave room for subpixel rounding even when two upright letters pass.
        const margin =
          (0.65 + (tiltA + tiltB > 0 ? height * 0.035 : 0)) *
          Math.min(1, (k - 1) / 6, (steps - k) / 6);
        const w = width + (height * (tiltA + tiltB)) / 2 + margin;
        const h =
          height + (a.path.width * tiltA + b.path.width * tiltB) / 2 + margin;
        const limit = Math.max(dx / w, dy / h);
        if (limit >= 1) continue;
        for (const point of [a0, a1, b0, b1])
          point.scale = Math.min(point.scale, limit);
      }
    }
  }
  // Ease down to each clearance limit in advance, never growing beyond it.
  for (const { poses } of routes) {
    for (let i = 1; i < steps; i++)
      poses[i]!.scale = Math.min(poses[i]!.scale, poses[i - 1]!.scale + 0.075);
    for (let i = steps - 1; i > 0; i--)
      poses[i]!.scale = Math.min(poses[i]!.scale, poses[i + 1]!.scale + 0.075);
    for (let pass = 0; pass < 2; pass++) {
      const scales = poses.map((p) => p.scale);
      for (let i = 1; i < steps; i++) {
        poses[i]!.scale = Math.min(
          scales[i]!,
          (scales[i - 1]! + 2 * scales[i]! + scales[i + 1]!) / 4,
        );
      }
    }
  }
}

export function fly(
  paths: Travel[],
  height: number,
  clearance: number,
  seed?: number,
) {
  const random = randomSource(seed ?? Math.random() * 4294967296);
  const routes: Route[] = [];
  const near = (p: Travel) =>
    Math.hypot(p.from.x - p.to.x, p.from.y - p.to.y) < height * 0.13;
  const still = paths.filter(near);
  const moving = paths.filter((p) => !near(p));
  if (
    !moving.length &&
    still.every((p) => p.from.x === p.to.x && p.from.y === p.to.y)
  )
    return [];
  const rows = lanes(moving, random);
  const sign = random() < 0.5 ? -1 : 1;
  const reverse = random() < 0.5;
  const span = Math.max(1, paths.length - 1);
  const reach = height * clearance;
  const levels = still.length ? Math.ceil(rows.length / 2) : 0;
  rows.forEach((row, i) => {
    const lane = levels
      ? ((i % 2 ? -1 : 1) * (levels - Math.floor(i / 2))) / levels
      : rows.length === 1
        ? 1
        : 1 - (2 * i) / (rows.length - 1);
    const lift =
      sign *
      reach *
      (lane === 0
        ? (random() - 0.5) * 0.27
        : lane * (0.965 + 0.035 * random()));
    const shift = (random() - 0.5) * 0.052;
    // A shared horizontal clock preserves spacing inside a lane, even for narrow glyphs.
    for (const path of row) {
      const order = paths.indexOf(path) / span;
      const delay = 0.078 * (reverse ? 1 - order : order);
      const bank =
        Math.sign(path.to.x - path.from.x) *
        Math.min(9, (8 * height) / Math.max(1, path.width));
      const crest = 0.1 + random() * 0.055;
      const poses = Array.from({ length: steps + 1 }, (_, k) => {
        const t = k / steps;
        const u = smooth((t - 0.192 - shift) / 0.616);
        const arch =
          smooth((t - delay) / 0.215) *
          smooth((1 - t - (0.078 - delay)) / 0.215);
        const wave = arch * (1 - crest * (2 * t - 1) ** 2);
        return {
          x: path.from.x + path.width / 2 + (path.to.x - path.from.x) * u,
          y: path.from.y + (path.to.y - path.from.y) * u + lift * wave,
          turn: arch ? bank * arch * Math.sin(Math.PI * u) : 0,
          scale: 1 - 0.16 * arch,
        };
      });
      routes.push({ path, poses });
    }
  });
  for (const path of still) {
    const x = centre(path);
    let at = 0,
      push = 0,
      nearest = Infinity;
    for (const route of routes) {
      const first = route.poses[0]!,
        last = route.poses[steps]!;
      if ((first.x - x) * (last.x - x) >= 0) continue;
      route.poses.forEach((pose, k) => {
        const dist = Math.hypot(2 * (pose.x - x), pose.y - path.to.y);
        if (dist >= nearest || dist > height * 1.5) return;
        nearest = dist;
        at = k / steps;
        push = Math.sign(path.to.y - pose.y) * 0.055 * height;
      });
    }
    const poses = Array.from({ length: steps + 1 }, (_, k) => {
      const t = k / steps;
      const u = smooth((t - 0.2) / 0.6);
      const pulse =
        k === 0 || k === steps
          ? 0
          : smooth((t - at + 0.18) / 0.18) -
            1.3 * smooth((t - at) / 0.16) +
            0.3 * smooth((t - at - 0.16) / 0.16);
      return {
        x: x + (path.to.x - path.from.x) * u,
        y: path.from.y + (path.to.y - path.from.y) * u + push * pulse,
        turn: 0,
        scale: 1 - (push ? 0.055 * pulse : 0),
      };
    });
    routes.push({ path, poses });
  }
  separate(routes, height);
  return routes;
}
