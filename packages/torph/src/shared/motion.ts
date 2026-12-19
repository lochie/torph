import type { Letter, Move } from "./letters";

export function draw(layer: HTMLElement, letter: Letter, plugin = false) {
  const box = document.createElement("span");
  box.textContent = letter.text;
  box.style.cssText =
    (plugin ? "" : "all:initial;") +
    "position:absolute;left:0;top:0;white-space:pre;line-height:1;transform-origin:0 0;pointer-events:none;user-select:none";
  Object.assign(box.style, letter.face);
  box.style.color = letter.color;
  layer.append(box);
  return box;
}

export function bounds(box: Element) {
  const range = document.createRange();
  range.selectNodeContents(box);
  return range.getBoundingClientRect();
}

function frames({ from, to }: Move, natural: DOMRect): Keyframe[] {
  const pose = (letter: Letter, dy = 0, opacity = letter.opacity) => {
    const { rect, color } = letter;
    const scale = rect.height / natural.height;
    const x = rect.left - natural.left * scale;
    const y = rect.top - natural.top * scale + dy;
    return {
      transform: `translate(${x}px,${y}px) scale(${scale})`,
      color,
      opacity,
    };
  };
  if (from && to) return [pose(from), pose(to)];
  if (to) return [pose(to, to.rect.height * 0.32, 0), pose(to)];
  return [pose(from!), pose(from!, -from!.rect.height * 0.32, 0)];
}

function sameFace(a: Letter, b: Letter) {
  if (a.face === b.face) return true;
  for (const key of Object.keys(a.face) as (keyof Letter["face"])[]) {
    if (key === "fontSize" || (key === "letterSpacing" && a.text.length === 1))
      continue;
    if (a.face[key] !== b.face[key]) return false;
  }
  return true;
}

export function unchanged(before: Letter[], after: Letter[]) {
  return (
    before.length === after.length &&
    after.every((to, i) => {
      const from = before[i]!;
      return (
        !from.blend &&
        from.text === to.text &&
        from.color === to.color &&
        from.opacity === to.opacity &&
        from.rect.x === to.rect.x &&
        from.rect.y === to.rect.y &&
        from.rect.width === to.rect.width &&
        from.rect.height === to.rect.height &&
        from.face.fontSize === to.face.fontSize &&
        sameFace(from, to)
      );
    })
  );
}

export function paint(layer: HTMLElement, moves: Move[]) {
  return moves.flatMap(({ from, to }, index) => {
    const make = (letter: Letter, move: Move) => ({
      box: draw(layer, letter),
      letter,
      move,
      index,
    });
    if (from?.blend) {
      const other = { ...from, ...from.blend, blend: undefined };
      const main = {
        ...from,
        opacity: from.opacity - other.opacity,
        blend: undefined,
      };
      if (!to)
        return [make(main, { from: main }), make(other, { from: other })];
      const [outgoing, incoming] = sameFace(main, to)
        ? [other, main]
        : [main, other];
      if (sameFace(incoming, to))
        return [
          make(outgoing, { from: outgoing, to: { ...to, opacity: 0 } }),
          make(to, { from: incoming, to }),
        ];
    }
    // Both faces follow the same path so a new weight or typeface never snaps on arrival.
    if (from && to && !sameFace(from, to)) {
      return [
        make(from, { from, to: { ...to, opacity: 0 } }),
        make(to, { from: { ...from, opacity: 0 }, to }),
      ];
    }
    return [make((to ?? from)!, { from, to })];
  });
}

export type Boxes = ReturnType<typeof paint>;

export function snapshot(boxes: Boxes) {
  const letters: Letter[] = [];
  let previous = -1;
  for (const { box, letter, index } of boxes) {
    if (!box.isConnected) continue;
    const style = getComputedStyle(box);
    const opacity = Number(style.opacity);
    if (!opacity) continue;
    // A crossfade paints two faces of one glyph. Match it only once on reversal.
    if (previous === index) {
      const glyph = letters.at(-1)!;
      glyph.blend = { face: letter.face, opacity };
      glyph.opacity += opacity;
      continue;
    }
    previous = index;
    letters.push({
      ...letter,
      blend: undefined,
      rect: box.hasAttribute("torph-slot")
        ? box.getBoundingClientRect()
        : bounds(box.firstElementChild ?? box),
      opacity,
      color: style.color,
    });
  }
  return letters;
}

export function animate(
  boxes: Boxes,
  sizes: DOMRect[],
  targets: HTMLElement[],
  count: number,
  { duration, ease }: { duration: number; ease: string },
  animations: Set<Animation>,
) {
  if (sizes.some((size) => !size.height)) return false;
  for (const [i, { box, move, index }] of boxes.entries()) {
    const delay = move.to
      ? duration * (move.from ? (0.16 * index) / count : 0.42)
      : 0;
    animations.add(
      box.animate(frames(move, sizes[i]!), {
        duration: move.to ? duration - delay : duration * 0.3,
        delay,
        easing: ease,
        fill: "both",
      }),
    );
  }
  // Opacity leaves the real destination in the accessibility tree and preserves author styles.
  for (const el of targets)
    animations.add(
      el.animate([{ opacity: 0 }, { opacity: 0 }], { duration, fill: "both" }),
    );
  return true;
}
