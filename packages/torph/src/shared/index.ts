import { BASE_DEFAULTS, type BaseMorphOptions } from "../lib/utils/types";
import { resolveEase } from "../lib/utils/spring";
import { measure, match, type Letter, type Unit } from "./letters";
import type { AnyPlugin } from "../lib/text-morph/plugin";
import { playPlugins } from "./plugins";
import {
  animate,
  bounds,
  paint,
  snapshot,
  unchanged,
  type Boxes,
} from "./motion";

type Trip = Pick<
  BaseMorphOptions,
  "duration" | "ease" | "locale" | "respectReducedMotion" | "disabled"
> & { plugins?: readonly AnyPlugin[] };
export type SharedTextOptions = Trip & {
  unit?: Unit;
};

type Labels = HTMLElement | readonly HTMLElement[] | null;
function labels(input: Labels): HTMLElement[] {
  if (!input) return [];
  return "nodeType" in input ? [input] : [...new Set(input)];
}

function groups(root: ParentNode, flights: Map<string, Flight>) {
  const result = new Map<string, HTMLElement[]>();
  for (const el of root.querySelectorAll<HTMLElement>("[data-shared-id]")) {
    const id = el.dataset.sharedId;
    // A flight hides its own targets until the overlay is removed.
    if (
      !id ||
      el.checkVisibility?.({
        visibilityProperty: true,
        opacityProperty: !flights.get(id)?.targets.includes(el),
      }) === false
    )
      continue;
    const group = result.get(id);
    if (group) group.push(el);
    else result.set(id, [el]);
  }
  return result;
}

type Flight = {
  targets: HTMLElement[];
  freeze(): Letter[];
  stop(): void;
};

/** One scope for related components. Capture before unmount, then play after the destination lays out. */
export function createSharedText(options: SharedTextOptions = {}) {
  const pending = new Map<
    string,
    { letters: Letter[]; timer: ReturnType<typeof setTimeout> }
  >();
  const flights = new Map<string, Flight>();
  const locale = options.locale ?? BASE_DEFAULTS.locale;

  function cancel(id: string) {
    clearTimeout(pending.get(id)?.timer);
    pending.delete(id);
    flights.get(id)?.stop();
  }

  function capture(id: string, source: Labels) {
    const elements = labels(source);
    const flight = flights.get(id);
    const resume =
      flight &&
      elements.length === flight.targets.length &&
      elements.every((el, i) => el === flight.targets[i]);
    const letters =
      typeof elements[0]?.animate !== "function"
        ? []
        : resume
          ? flight.freeze()
          : measure(elements, locale, options.unit);
    // A reversal can include arrivals and departures together.
    if (!letters.length || letters.length > 256) return cancel(id);
    clearTimeout(pending.get(id)?.timer);
    if (!resume) flight?.stop();
    // An abandoned navigation must not supply a stale origin to a later visit.
    pending.set(id, {
      letters,
      timer: setTimeout(() => cancel(id), 2000),
    });
  }

  function settings(overrides?: Trip) {
    const config = { ...options, ...overrides };
    if (config.disabled) return;
    const media = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    const respect =
      config.respectReducedMotion ?? BASE_DEFAULTS.respectReducedMotion;
    if (respect && media?.matches) return;

    const { duration, ease } = resolveEase(
      config.ease ?? BASE_DEFAULTS.ease,
      config.duration ?? BASE_DEFAULTS.duration,
    );
    if (!(duration > 0 && Number.isFinite(duration))) return;
    return {
      duration,
      ease,
      media: respect ? media : undefined,
      locale: config.locale ?? locale,
      plugins: config.plugins ?? [],
    };
  }

  type Settings = NonNullable<ReturnType<typeof settings>>;
  function prepare(id: string, targets: HTMLElement[], config: Settings) {
    const before = pending.get(id)?.letters;
    if (!before) return;
    cancel(id);
    for (const other of flights.values())
      if (other.targets.some((el) => targets.includes(el))) other.stop();
    const after = measure(targets, config.locale, options.unit);
    if (!after.length || unchanged(before, after)) return;
    const layer = document.createElement("div");
    layer.setAttribute("torph-shared", "");
    layer.setAttribute("aria-hidden", "true");
    layer.inert = true;
    layer.style.cssText =
      "all:initial;position:fixed;inset:0;z-index:2147483647;pointer-events:none;user-select:none;overflow:clip;visibility:hidden";
    const boxes = config.plugins.length
      ? []
      : paint(layer, match(before, after));
    return { id, before, after, targets, layer, boxes };
  }
  type Plan = NonNullable<ReturnType<typeof prepare>>;

  function launch(plans: Plan[], config: Settings) {
    if (!plans.length) return [];
    // Measure all groups before the first animation changes styles.
    document.body.append(...plans.map((plan) => plan.layer));
    try {
      const sizes = plans.map((plan) =>
        plan.boxes.map(({ box }) => bounds(box)),
      );
      return plans.map((plan, i) => start(plan, config, sizes[i]!));
    } catch (error) {
      for (const { layer } of plans) layer.remove();
      throw error;
    }
  }

  async function start(
    plan: Plan,
    config: Settings,
    sizes: DOMRect[],
  ): Promise<boolean> {
    const { id, before, after, targets, layer } = plan;
    const { duration, ease, media, plugins } = config;
    let boxes: Boxes = plan.boxes;
    const animations = new Set<Animation>();
    const events = new AbortController();
    const stop = () => flight.stop();
    const observer = new MutationObserver((records) => {
      if (
        targets.some(
          (el) =>
            !el.isConnected ||
            records.some((record) => el.contains(record.target)),
        )
      )
        stop();
    });
    const flight: Flight = {
      targets,
      freeze() {
        // Keep the frame visible until the incoming route has mounted.
        observer.disconnect();
        for (const animation of animations) {
          if (
            animation.playState === "idle" ||
            animation.playState === "finished"
          )
            continue;
          const time = animation.currentTime;
          animation.pause();
          if (time !== null) animation.currentTime = time;
        }
        return snapshot(boxes);
      },
      stop() {
        if (flights.get(id) !== flight) return;
        flights.delete(id);
        observer.disconnect();
        events.abort();
        for (const animation of animations) animation.cancel();
        layer.remove();
      },
    };
    flights.set(id, flight);
    try {
      const listen = { signal: events.signal, capture: true };
      window.addEventListener("scroll", stop, listen);
      window.addEventListener("resize", stop, listen);
      window.addEventListener("pagehide", stop, listen);
      document.fonts?.addEventListener("loadingdone", stop, listen);
      media?.addEventListener("change", stop, listen);
      for (const el of targets) {
        observer.observe(el, {
          subtree: true,
          childList: true,
          characterData: true,
          attributes: true,
        });
        for (let parent = el.parentNode; parent; parent = parent.parentNode)
          observer.observe(parent, { childList: true });
      }
      let done: Promise<unknown>;
      if (plugins.length) {
        const result = playPlugins(
          layer,
          before,
          after,
          targets,
          plugins,
          config.locale,
          duration,
          ease,
          events.signal,
          animations,
        );
        if (!result) return false;
        boxes = result.boxes;
        done = result.done;
      } else {
        if (!animate(boxes, sizes, targets, after.length, config, animations))
          return false;
        done = Promise.all(Array.from(animations, (a) => a.finished));
      }
      layer.style.visibility = "visible";
      await done;
      return flights.get(id) === flight;
    } catch (error) {
      if (
        events.signal.aborted ||
        (error instanceof DOMException && error.name === "AbortError")
      )
        return false;
      throw error;
    } finally {
      flight.stop();
    }
  }

  async function play(
    id: string,
    destination: Labels,
    overrides?: Trip,
  ): Promise<boolean> {
    if (!pending.has(id)) return false;
    const config = settings(overrides);
    if (!config) {
      cancel(id);
      return false;
    }
    const plan = prepare(id, labels(destination), config);
    if (!plan) return false;
    return launch([plan], config)[0]!;
  }

  /** Match data-shared-id groups across one synchronous render or awaited route change. */
  async function transition(
    root: ParentNode,
    update: () => void | Promise<void>,
    overrides?: Trip,
  ) {
    const config = settings(overrides);
    if (!config) {
      if (flights.size || pending.size) {
        for (const el of root.querySelectorAll<HTMLElement>(
          "[data-shared-id]",
        )) {
          if (el.dataset.sharedId) cancel(el.dataset.sharedId);
        }
      }
      await update();
      return false;
    }
    const captures = new Map<string, Letter[]>();
    try {
      for (const [id, elements] of groups(root, flights)) {
        capture(id, elements);
        const saved = pending.get(id);
        if (saved) captures.set(id, saved.letters);
      }
      const ready = update();
      if (ready) await ready;
      if (!captures.size || config.media?.matches) return false;
      // Reveal old targets before discovering which panel is now visible.
      for (const [id, letters] of captures)
        if (pending.get(id)?.letters === letters) flights.get(id)?.stop();
      const next = groups(root, flights);
      const plans: Plan[] = [];
      for (const [id, letters] of captures) {
        // A newer navigation may have replaced this capture while the route loaded.
        if (pending.get(id)?.letters !== letters) continue;
        const targets = next.get(id);
        if (!targets) continue;
        const plan = prepare(id, targets, config);
        if (plan) plans.push(plan);
      }
      return (await Promise.all(launch(plans, config))).some(Boolean);
    } finally {
      for (const [id, letters] of captures)
        if (pending.get(id)?.letters === letters) cancel(id);
    }
  }

  function destroy() {
    for (const id of pending.keys()) cancel(id);
    for (const id of flights.keys()) cancel(id);
  }

  return { capture, play, transition, cancel, destroy };
}
