type Hole = { x: number; y: number };
const SIDE = 48,
  EM = 32,
  STRIDE = SIDE * 4,
  INK = 93;
let queue: Uint16Array;
const cache = new Map<string, Hole | null>();
let pen: CanvasRenderingContext2D | null | undefined;

// Discard the outside, then find the widest enclosed horizontal span.
function scan(
  g: CanvasRenderingContext2D,
  font: string,
  char: string,
): Hole | null {
  g.font = font;
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.clearRect(0, 0, SIDE, SIDE);
  g.fillText(char, SIDE / 2, SIDE / 2);
  const pixels = g.getImageData(0, 0, SIDE, SIDE).data;
  if (pixels.length !== SIDE * STRIDE) return null;
  queue ??= new Uint16Array(SIDE * SIDE);
  let length = 0;
  function visit(n: number) {
    const i = n * 4 + 3;
    if (pixels[i]! >= INK) return;
    pixels[i] = 255;
    queue[length++] = n;
  }
  visit(0);
  for (let i = 0; i < length; i++) {
    const n = queue[i]!;
    if (n % SIDE) visit(n - 1);
    if (n % SIDE < SIDE - 1) visit(n + 1);
    if (n >= SIDE) visit(n - SIDE);
    if (n < SIDE * (SIDE - 1)) visit(n + SIDE);
  }
  let best = 2,
    hole = null;
  for (let y = 1; y < SIDE - 1; y++) {
    let width = 0;
    for (let x = 1; x < SIDE - 1; x++) {
      const i = (y * SIDE + x) * 4 + 3;
      width =
        pixels[i]! < INK &&
        pixels[i - STRIDE]! < INK &&
        pixels[i + STRIDE]! < INK
          ? width + 1
          : 0;
      if (width > best) {
        best = width;
        hole = {
          x: (x + 1 - width / 2 - SIDE / 2) / EM,
          y: (y + 0.5 - SIDE / 2) / EM,
        };
      }
    }
  }
  return hole;
}

export function counter(style: CSSStyleDeclaration, from: string, to: string) {
  if (pen === undefined) {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = SIDE;
    pen = canvas.getContext("2d", { willReadFrequently: true });
    document.fonts?.addEventListener("loadingdone", () => cache.clear());
  }
  if (!pen) return;
  const font = `${style.fontStyle} ${style.fontWeight} ${EM}px ${style.fontFamily}`;
  const chars = new Set((from + to).match(/[\p{L}\p{N}]/gu));
  const order = [...chars].sort((a, b) => score(b) - score(a));
  function score(c: string) {
    return (
      Number(from.includes(c) && to.includes(c)) * 2 + Number(/[oO0]/.test(c))
    );
  }
  for (const char of order.slice(0, 8)) {
    const key = font + ":" + char;
    if (!cache.has(key)) {
      if (cache.size >= 128) cache.clear();
      try {
        cache.set(key, scan(pen, font, char));
      } catch {
        // Privacy settings can block canvas readback.
        pen = null;
        return;
      }
    }
    const hole = cache.get(key);
    if (hole) return { char, ...hole };
  }
}
