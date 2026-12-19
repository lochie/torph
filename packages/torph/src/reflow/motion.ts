import type { Word } from "./layout";

export type ReflowMotion = "fade" | "arc" | "cascade" | "orbit";

// Spread the bends across Torph’s fast ease-out, keeping all words on the same clock.
const steps = 20;
export const stops = Array.from(
  { length: steps + 1 },
  (_, i) => 1 - (1 - i / steps) ** 3.7,
);
function clamp(value: number, low = 0, high = 1) {
  return Math.max(low, Math.min(high, value));
}
function mix(a: number, b: number, t: number) {
  return a + (b - a) * t;
}
function center(w: Word) {
  return w.y + w.height / 2;
}
function separated(a: Word, b: Word) {
  return a.x + a.width <= b.x;
}
function apart(a: Word, b: Word, c: Word, d: Word) {
  return (
    (separated(a, c) && separated(b, d)) || (separated(c, a) && separated(d, b))
  );
}

// Neighbours whose horizontal paths can meet stay vertically ordered at both ends of that segment.
function lanes(paths: Word[][], margin: number) {
  const last = stops.length - 1;
  const top = Math.min(...paths.flatMap((p) => [p[0]!.y, p[last]!.y])) - margin;
  const bottom = Math.max(
    ...paths.flatMap((p) => [
      p[0]!.y + p[0]!.height,
      p[last]!.y + p[last]!.height,
    ]),
  );
  const fixed = paths.map(
    (p) =>
      p[0]!.x === p[last]!.x &&
      p[0]!.y === p[last]!.y &&
      p[0]!.width === p[last]!.width &&
      p[0]!.height === p[last]!.height,
  );
  const frames = stops.map((_, k) => paths.map((p) => p[k]!));
  const wanted = frames.map((frame) => frame.map((w) => w.y));
  const edges = frames.map((frame) => frame.map(() => [] as number[]));
  const scales = frames.map(() => 1);

  for (let k = 1; k < last; k++) {
    const row = frames[k]!,
      depth = row.map(() => 0);
    const prev = frames[k - 1]!,
      next = frames[k + 1]!;
    for (const [i, word] of row.entries()) {
      for (let j = 0; j < i; j++) {
        if (
          apart(prev[i]!, word, prev[j]!, row[j]!) &&
          apart(word, next[i]!, row[j]!, next[j]!)
        )
          continue;
        edges[k]![i]!.push(j);
        depth[i] = Math.max(depth[i]!, depth[j]! + row[j]!.height + 1);
      }
    }
    const span = Math.max(...depth.map((d, i) => d + row[i]!.height));
    scales[k] = Math.min(1, (bottom - top + row[0]!.height * 0.3) / span);
  }

  // Ease into tight passages without widening any of the measured horizontal intervals.
  for (let k = 1; k < last; k++) {
    const clearance = Math.min(
      ...scales.map((f, j) => f + Math.abs(k - j) * 0.065),
    );
    if (clearance >= 1) continue;
    for (const [i, w] of frames[k]!.entries()) {
      if (fixed[i]) continue;
      const b = paths[i]![last]!;
      const scale = Math.max(
        clearance,
        Math.min(1, (b.height * 0.45) / w.height),
      );
      w.x += (w.width * (1 - scale)) / 2;
      w.width *= scale;
      w.height *= scale;
    }
  }

  // Smooth along time, then project onto the allowed lanes again to preserve clearance.
  for (let pass = 0; pass < 3; pass++) {
    for (let k = 1; k < last; k++) {
      const row = frames[k]!,
        adj = edges[k]!;
      const goal = row.map((w, i) =>
        pass === 0
          ? w.y
          : (wanted[k]![i]! +
              4 * (frames[k - 1]![i]!.y + frames[k + 1]![i]!.y)) /
            9,
      );
      const low = goal.slice(),
        high = goal.map((y, i) => Math.min(y, bottom - row[i]!.height));
      for (let i = 0; i < paths.length; i++)
        for (const j of adj[i]!)
          low[i] = Math.max(low[i]!, low[j]! + row[j]!.height + 1);
      for (let i = paths.length - 1; i >= 0; i--)
        for (const j of adj[i]!)
          high[j] = Math.min(high[j]!, high[i]! - row[j]!.height - 1);
      for (let i = 0; i < paths.length; i++) {
        const w = row[i]!;
        w.y = fixed[i]
          ? wanted[k]![i]!
          : Math.max(top, (low[i]! + high[i]!) / 2);
        for (const j of adj[i]!)
          w.y = Math.max(w.y, row[j]!.y + row[j]!.height + 1);
      }
    }
  }
}

export function flights(
  from: Word[],
  to: Word[],
  motion: Exclude<ReflowMotion, "fade">,
) {
  const sourceTop = Math.min(...from.map(center));
  const sourceBottom = Math.max(...from.map(center));
  const top = Math.min(sourceTop, ...to.map(center));
  const bottom = Math.max(sourceBottom, ...to.map(center));
  const left = Math.min(...from.map((a) => a.x), ...to.map((a) => a.x));
  const right = Math.max(
    ...from.map((a) => a.x + a.width),
    ...to.map((a) => a.x + a.width),
  );
  const originX = (left + right) / 2;
  const originY = (top + bottom) / 2;
  const sourceHeight = Math.max(1, sourceBottom - sourceTop);
  const stagger = motion === "cascade" ? 0.54 : 0;
  const shrink = motion === "orbit" ? 0.39 : motion === "cascade" ? 0.18 : 0.25;
  const paths = from.map((a, i) => {
    const b = to[i]!;
    const startX = a.x + a.width / 2,
      startY = center(a);
    const dx = b.x + b.width / 2 - startX,
      dy = center(b) - startY;
    const h = Math.min(a.height, b.height);
    const distance = Math.hypot(dx, dy);
    const travel = Math.min(1, distance / (2 * h));
    const delay = (stagger * (startY - sourceTop)) / sourceHeight;
    return stops.map((_, k) => {
      if (!k) return a;
      if (k === steps) return b;
      const phase = clamp((k / steps - delay) / (1 - stagger));
      const q = clamp((phase - 0.1) / 0.8);
      const t = q * q * (3 - 2 * q);
      const wave = 4 * t * (1 - t) * travel;
      const size = mix(a.height, b.height, t);
      const scale = Math.max(
        Math.min(1, (b.height * 0.55) / size),
        1 - shrink * Math.min(1, phase * 5, (1 - phase) * 5) * travel,
      );
      const width = mix(a.width, b.width, t) * scale,
        height = size * scale;
      let x = startX + dx * t,
        y = startY + dy * t;
      if (motion === "arc") {
        y -= Math.min(2.4 * h, distance * 0.36) * wave;
        x += clamp(dy * 0.65, -1.7 * h, 1.7 * h) * wave;
      } else if (motion === "orbit") {
        const rx = (right - left) / 2,
          ry = Math.max(h, (bottom - top) / 2);
        const u = (x - originX) / rx,
          v = (y - originY) / ry;
        // Rotate the paragraph in elliptical coordinates, without tilting the words.
        const angle = wave * 0.66;
        const sin = Math.sin(angle),
          cos = Math.cos(angle);
        x = originX + rx * (u * cos - v * sin);
        y = originY + ry * (v * cos + u * sin);
      }
      return {
        text: a.text,
        x: clamp(x - width / 2, left, right - width),
        y: y - height / 2,
        width,
        height,
      };
    });
  });
  lanes(paths, motion === "arc" ? from[0]!.height * 0.56 : 0);
  return paths;
}
