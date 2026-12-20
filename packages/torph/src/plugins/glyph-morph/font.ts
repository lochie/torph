import { at, samples, type Outline } from "./outline";

// Follow the exposed edges of the font's coverage mask, clockwise around filled pixels.
export function trace(alpha: Uint8ClampedArray, width: number) {
  const edges = new Map<number, number[]>();
  function add(a: number, b: number) {
    const next = edges.get(a);
    if (next) next.push(b);
    else edges.set(a, [b]);
  }
  const stride = width + 1;
  const filled = (i: number) => alpha[i * 4 + 3]! >= 128;
  for (let i = 0; i < alpha.length / 4; i++) {
    if (!filled(i)) continue;
    const x = i % width;
    const a = i + Math.floor(i / width),
      b = a + 1,
      c = b + stride,
      d = a + stride;
    if (!filled(i - width)) add(a, b);
    if (x === width - 1 || !filled(i + 1)) add(b, c);
    if (!filled(i + width)) add(c, d);
    if (!x || !filled(i - 1)) add(d, a);
  }
  const rings: Outline = [];
  for (const first of edges.keys()) {
    const points: Outline[number] = [];
    let i = first;
    while (edges.has(i)) {
      points.push([i % stride, Math.floor(i / stride)]);
      const choices = edges.get(i)!;
      if (choices.length === 1) edges.delete(i);
      i = choices.pop()!;
    }
    if (i === first && points.length >= 6) rings.push(points);
  }
  return rings;
}

const em = 160,
  pad = 32;
export function fontOutline(
  text: string,
  font: string,
  units: number,
  doc: Document,
) {
  const canvas = doc.createElement("canvas");
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return null;
  ctx.font = font;
  const width = Math.ceil(ctx.measureText(text).width) + pad * 2;
  if (width > em * 4) return null;
  canvas.width = width;
  canvas.height = em + pad * 3;
  ctx.font = font;
  ctx.fillText(text, pad, em + pad);
  const shapes = trace(
    ctx.getImageData(0, 0, width, canvas.height).data,
    width,
  );
  if (!shapes.length) return null;
  const paths = shapes.map((points) => {
    let area = 0;
    const ring: Outline[number] = [];
    for (let i = 0; i < points.length; i++) {
      const [x, y] = points[i]!;
      const prev = points[(i + points.length - 1) % points.length]!;
      const next = points[(i + 1) % points.length]!;
      area += x * next[1] - y * next[0];
      ring.push([
        (((prev[0] + 2 * x + next[0]) / 4 - pad) * units) / em,
        (((prev[1] + 2 * y + next[1]) / 4 - pad - em) * units) / em,
      ]);
    }
    const contour = Array.from({ length: samples }, (_, i) =>
      at(ring, (i * ring.length) / samples),
    );
    return { area, contour };
  });
  // Keep counters together before pairing accents or dots, even if an accent is larger.
  paths.sort((a, b) => Math.abs(b.area) - Math.abs(a.area));
  const main = paths.shift()!;
  paths.sort((a, b) => Number(a.area > 0) - Number(b.area > 0));
  return [main.contour, ...paths.map((p) => p.contour)];
}

export function canvasFont(style: CSSStyleDeclaration) {
  return [style.fontStyle, style.fontWeight, em + "px", style.fontFamily].join(
    " ",
  );
}
