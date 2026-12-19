import type { Frame } from "../../lib/utils/flip";
import type { TorphPlugin } from "../../lib/text-morph/plugin";
import { classic } from "../../lib/text-morph/plugins";
import { ATTR_ITEM } from "../../lib/utils/constants";

export type MagneticOptions = {
  mode?: "attract" | "repel";
  /** Reach in CSS pixels from the nearest edge of each letter box. */
  radius?: number;
  /** Maximum travel in CSS pixels. */
  strength?: number;
};

const offset = "--torph-magnetic-offset";
const timing = "--torph-magnetic-timing";
const maxCompression = 0.18;
const active = "torph-magnetic";

function measure(root: HTMLElement, origin: DOMRect, axes: Readonly<Frame>) {
  // Hidden roots have zero axes until their first visible layout.
  const { a, b, c, d } =
    axes.a || axes.b || axes.c || axes.d ? axes : { a: 1, b: 0, c: 0, d: 1 };
  const det = a * d - b * c;
  const sx = Math.hypot(a, b),
    sy = Math.hypot(c, d);
  if (!Number.isFinite(det) || Math.abs(det) < 1e-6) return;
  // Project into the line's axes while keeping the radius and travel in screen pixels.
  const xOf = (x: number, y: number) => ((d * x - c * y) * sx) / det;
  const yOf = (x: number, y: number) => ((a * y - b * x) * sy) / det;
  const rotated = b !== 0 || c !== 0;
  const letters = Array.from(
    root.querySelectorAll<HTMLElement>(`:scope > [${ATTR_ITEM}]:not(br)`),
    (box) => {
      const rect = box.getBoundingClientRect();
      const x = rect.left + rect.width / 2 - origin.left;
      const y = rect.top + rect.height / 2 - origin.top;
      return {
        box,
        x: xOf(x, y),
        y: Math.round(yOf(x, y) * 64) / 64,
        halfWidth: (rotated ? box.offsetWidth * sx : rect.width) / 2,
        halfHeight: (rotated ? box.offsetHeight * sy : rect.height) / 2,
        dx: 0,
        dy: 0,
        value: "",
      };
    },
  ).sort((a, b) => a.y - b.y || a.x - b.x);
  return { letters, sx, sy, xOf, yOf };
}

// Limit compression from either side without moving neighbours outside the field.
function space(letters: NonNullable<ReturnType<typeof measure>>["letters"]) {
  for (let i = 1; i < letters.length; i++) {
    const left = letters[i - 1]!,
      right = letters[i]!;
    if (left.y !== right.y || right.dx >= 0) continue;
    const room = (right.x - left.x) * maxCompression;
    if (left.dx > 0) {
      const share = Math.min(1, room / (left.dx - right.dx));
      left.dx *= share;
      right.dx *= share;
    } else right.dx = Math.max(right.dx, left.dx - room);
  }
  for (let i = letters.length - 2; i >= 0; i--) {
    const left = letters[i]!,
      right = letters[i + 1]!;
    if (left.y === right.y && left.dx > 0)
      left.dx = Math.min(
        left.dx,
        Math.max(0, right.dx) + (right.x - left.x) * maxCompression,
      );
  }
}

/** Pull letters towards a pointer or push them away between text changes. */
export function magnetic({
  mode = "attract",
  radius = 140,
  strength = 24,
}: MagneticOptions = {}): TorphPlugin {
  const direction = mode === "repel" ? -1 : 1;
  const radiusSquared = radius * radius;
  return {
    ...classic(),
    name: "magnetic",
    key: `${mode}:${radius}:${strength}`,
    letters: true,
    boxes: () => true,
    css: `[${active}] > [${ATTR_ITEM}] {
      translate: var(${offset}, none);
      transition: translate var(${timing});
    }`,
    atRest(root, { duration, ease, signal, frame: axes }) {
      if (!(radius > 0 && strength > 0 && Number.isFinite(radius + strength)))
        return;
      let layout: ReturnType<typeof measure>;
      let frame = 0;
      let pointer: PointerEvent | undefined;

      function draw() {
        frame = 0;
        if (!pointer) return;
        const rect = root.getBoundingClientRect();
        if (!layout) {
          layout = measure(root, rect, axes);
          root.setAttribute(active, "");
        }
        if (!layout) return;
        const { letters, sx, sy, xOf, yOf } = layout;
        const px = pointer.clientX - rect.left,
          py = pointer.clientY - rect.top;
        const x = xOf(px, py);
        const y = yOf(px, py);
        for (const letter of letters) {
          const dx = x - letter.x;
          const dy = y - letter.y;
          // Measure reach from the resting box, but steer from its centre even inside the letter.
          const gapX = Math.max(0, Math.abs(dx) - letter.halfWidth);
          const gapY = Math.max(0, Math.abs(dy) - letter.halfHeight);
          const gapSquared = gapX * gapX + gapY * gapY;
          if (gapSquared >= radiusSquared) {
            letter.dx = letter.dy = 0;
            continue;
          }
          const falloff = 1 - gapSquared / radiusSquared;
          const distance = Math.sqrt(dx * dx + dy * dy);
          const pull =
            direction *
            Math.min(0.8, strength / Math.max(1, distance)) *
            falloff *
            falloff;
          letter.dx = dx * pull;
          letter.dy = dy * pull;
        }
        space(letters);
        for (const letter of letters) {
          const value =
            letter.dx || letter.dy
              ? `${letter.dx / sx}px ${letter.dy / sy}px`
              : "";
          if (letter.value === value) continue;
          letter.value = value;
          letter.box.style.setProperty(offset, value);
        }
      }

      function move(event: PointerEvent) {
        if (!event.isPrimary) return;
        pointer = event;
        if (!frame) frame = requestAnimationFrame(draw);
      }

      function release() {
        if (!pointer) return;
        cancelAnimationFrame(frame);
        frame = 0;
        pointer = undefined;
        for (const letter of layout?.letters ?? []) {
          if (!letter.value) continue;
          letter.box.style.removeProperty(offset);
          letter.value = "";
        }
      }

      function reset() {
        root.removeAttribute(active);
        release();
        layout = undefined;
      }

      function end(event: PointerEvent) {
        if (
          pointer?.pointerId === event.pointerId &&
          (event.type !== "pointerup" || event.pointerType !== "mouse")
        )
          release();
      }

      const options = { signal, passive: true };
      root.style.setProperty(timing, `${duration}ms ${ease}`);
      root.setAttribute(active, "");
      root.addEventListener("pointermove", move, options);
      root.addEventListener("pointerdown", move, options);
      root.addEventListener("pointerleave", end, options);
      root.addEventListener("pointercancel", end, options);
      root.addEventListener("pointerup", end, options);
      window.addEventListener("blur", release, options);
      document.addEventListener("visibilitychange", release, options);
      window.addEventListener(
        "scroll",
        ({ target }) => {
          if (
            pointer &&
            (target === window ||
              (target instanceof Node && target.contains(root)))
          )
            release();
        },
        { ...options, capture: true },
      );
      let observed = false;
      const resize = new ResizeObserver(() => {
        if (observed && layout) reset();
        observed = true;
      });
      resize.observe(root);
      signal.addEventListener("abort", () => {
        resize.disconnect();
        reset();
        root.style.removeProperty(timing);
      });
    },
  };
}
