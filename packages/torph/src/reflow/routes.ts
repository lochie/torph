import type { Word } from "./layout";

// With a reading order, keep Fade active until a column crossing is safe to interrupt.
export function contact(a: Word, b: Word, c: Word, d: Word, order = 0) {
  let enter = 0,
    leave = 1;
  function edge(start: number, end: number) {
    if (start <= 0 && end <= 0) return false;
    if (start <= 0) enter = Math.max(enter, start / (start - end));
    else if (end <= 0) leave = Math.min(leave, start / (start - end));
    return enter < leave;
  }
  if (
    !edge(a.x + a.width - c.x, b.x + b.width - d.x) ||
    !edge(c.x + c.width - a.x, d.x + d.width - b.x) ||
    (order <= 0 && !edge(a.y + a.height - c.y, b.y + b.height - d.y)) ||
    (order >= 0 && !edge(c.y + c.height - a.y, d.y + d.height - b.y))
  )
    return null;
  return { enter, leave };
}

export function routes(from: Word[], to: Word[], opacity: number[]) {
  const priority = from.map((a, i) => {
    const b = to[i]!;
    return { i, distance: Math.hypot(b.x - a.x, b.y - a.y) };
  });
  // Give stationary and visible words priority during a reversal.
  priority.sort(
    (a, b) =>
      Number(opacity[a.i] === 0) - Number(opacity[b.i] === 0) ||
      a.distance - b.distance ||
      a.i - b.i,
  );
  const blocked = from.map(() => ({ enter: 1, leave: 0 }));
  for (let i = 0; i < priority.length; i++) {
    const a = priority[i]!.i;
    for (let j = 0; j < i; j++) {
      const b = priority[j]!.i;
      const hit = contact(from[a]!, to[a]!, from[b]!, to[b]!, a - b);
      if (!hit) continue;
      if (
        hit.enter === 0 &&
        opacity[a]! > 0 &&
        opacity[b]! > 0 &&
        contact(from[a]!, from[a]!, from[b]!, from[b]!)
      )
        return null;
      if (hit.leave >= 1) return null;
      const other = blocked[b]!;
      if (other.enter <= hit.enter && other.leave >= hit.leave) continue;
      const window = blocked[a]!;
      window.enter = Math.min(window.enter, hit.enter);
      window.leave = Math.max(window.leave, hit.leave);
    }
  }
  return blocked;
}

// Give fully hidden words a free starting position before leaving Fade.
export function reveal(words: Word[], opacity: number[]) {
  const left = Math.min(...words.map((w) => w.x));
  const right = Math.max(...words.map((w) => w.x + w.width));
  const columns = 32;
  const step = (right - left) / columns;
  for (const [i, w] of words.entries()) {
    if (opacity[i] !== 0) continue;
    const cx = w.x + w.width / 2,
      cy = w.y + w.height / 2;
    const placed = words.filter((_, j) => j < i || opacity[j] !== 0);
    let best = Infinity;
    let position: Omit<Word, "text"> | undefined;
    for (const scale of [1, 0.68, 0.45, 0.25]) {
      const width = w.width * scale,
        height = w.height * scale;
      const penalty = (1 - scale) * w.height;
      if (penalty >= best) break;
      // Try the current centre first, then alternate sides within the paragraph.
      for (let k = 0; k <= columns * 2; k++) {
        const distance = Math.ceil(k / 2) * step;
        if (distance + penalty >= best) break;
        const x = cx - width / 2 + (k % 2 ? distance : -distance);
        if (x < left || x + width > right) continue;
        let top = -Infinity,
          bottom = Infinity;
        for (const [j, other] of placed.entries()) {
          if (other.x >= x + width || other.x + other.width <= x) continue;
          if (j < i) top = Math.max(top, other.y + other.height + 1);
          else bottom = Math.min(bottom, other.y - height - 1);
          if (top > bottom) break;
        }
        if (top > bottom) continue;
        const y = Math.max(top, Math.min(cy - height / 2, bottom));
        const score = Math.hypot(distance, y + height / 2 - cy) + penalty;
        if (score < best) {
          position = { x, y, width, height };
          best = score;
        }
      }
    }
    if (!position) return false;
    Object.assign(w, position);
  }
  return true;
}
