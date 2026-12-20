import { ARRIVE } from "../../utils/animate";
import { parseEasing, slopeAt } from "../../utils/easing";
import { BASE_DEFAULTS } from "../../utils/types";

const curve = parseEasing(BASE_DEFAULTS.ease)!;
const slope = slopeAt(curve, 0);
const turnSegments = 12;

type Flight = {
  animation: Animation;
  duration: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  turn: boolean;
};

const flights = new WeakMap<Element, Flight>();

// A moving word can split into several independently redirected letters.
export function copySlide(
  source: Animation,
  child: HTMLElement,
  copy: Animation,
) {
  const target = (source.effect as KeyframeEffect | null)?.target;
  const flight = target && flights.get(target);
  if (!flight || flight.animation !== source) return;
  copy.playbackRate = source.playbackRate;
  flights.set(child, { ...flight, animation: copy });
}

export function takeVelocity(child: HTMLElement, duration: number) {
  const flight = flights.get(child);
  if (!flight) return;
  flights.delete(child);
  const { animation, duration: previous, x, y, vx, vy } = flight;
  const time = animation.currentTime;
  if (typeof time !== "number" || !(time >= 0 && time < previous)) return;
  // A second redirect in the same frame keeps the incoming speed. A fresh slide has none yet.
  if (!time && vx === -x && vy === -y) return;
  const t = time / previous;
  const rate =
    (slopeAt(curve, t) * animation.playbackRate * duration) /
    (previous * slope);
  if (!Number.isFinite(rate)) return;
  const u = curve(t);
  let cubicSlope = 3 * u * u;
  if (flight.turn) {
    // For turns read the tangent of the segment the browser is actually drawing.
    const a =
      Math.min(turnSegments - 1, Math.floor(u * turnSegments)) / turnSegments;
    const b = a + 1 / turnSegments;
    cubicSlope = a * a + a * b + b * b;
  }
  return {
    x: (vx - (x + vx) * cubicSlope) * rate,
    y: (vy - (y + vy) * cubicSlope) * rate,
  };
}

export function slide(
  child: HTMLElement,
  x: number,
  y: number,
  duration: number,
  ease: string,
  velocity?: { x: number; y: number },
) {
  const first: Keyframe = { transform: `translate(${x}px, ${y}px)` };
  const frames = [first];
  const standard = ease === BASE_DEFAULTS.ease && duration > 0;
  const distanceSquared = x * x + y * y;
  const canCarryVelocity = standard && distanceSquared > 0.25;
  let turn = false;
  let vx = -x,
    vy = -y;
  if (velocity && canCarryVelocity) {
    const { x: dx, y: dy } = velocity;
    const along = -(dx * x + dy * y) / distanceSquared;
    // The correction in eased time is k·u + (1−k)·u³. Bound the kick on a reversal.
    const k = Math.max(-0.5, Math.min(1.45, along));
    vx = -k * x;
    vy = -k * y;
    const cross = (dy * x - dx * y) / distanceSquared;
    turn = Math.abs(cross) > 0.001;
    if (!turn) {
      first.easing = `cubic-bezier(0.333333, ${k / 3}, 0.666667, ${(2 * k) / 3})`;
    } else {
      const lateral = Math.max(-0.5, Math.min(0.5, cross));
      vx -= lateral * y;
      vy += lateral * x;
      for (let i = 1; i < turnSegments; i++) {
        const u = i / turnSegments;
        // Keep the new tangent at the start and let the normal Torph ease settle at zero.
        const tx = x + vx * u - (x + vx) * u ** 3;
        const ty = y + vy * u - (y + vy) * u ** 3;
        frames.push({ transform: `translate(${tx}px, ${ty}px)` });
      }
    }
  }
  frames.push({ transform: "none" });
  const animation = child.animate(frames, {
    duration,
    easing: ease,
    fill: ARRIVE,
  });
  if (canCarryVelocity)
    flights.set(child, { animation, duration, x, y, vx, vy, turn });
  return animation;
}
