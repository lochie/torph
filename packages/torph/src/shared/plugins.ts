import {
  kindOwners,
  type AnyPlugin,
  type Motion,
  type MotionContext,
  type Hooks,
} from "../lib/text-morph/plugin";
import { addStyles, removeStyles } from "../lib/utils/styles";
import { draw, bounds, type Boxes } from "./motion";
import { boxIds, identify } from "./identity";
import type { Letter, Move } from "./letters";

type Phase = keyof Hooks<unknown>;
type Path = {
  box: HTMLElement;
  kind: string;
  width: number;
  from: DOMRect;
  to: DOMRect;
};
// The optional planner is also used by Flock before it hands each path to persist.
type Planner = AnyPlugin & {
  plan?(
    paths: readonly Path[],
    ctx: {
      state: unknown;
      ease: string;
      line: { height: number; clear: number };
      include(box: HTMLElement): void;
    },
  ): void;
};

function layout(
  root: HTMLElement,
  moves: Move[],
  plugins: readonly AnyPlugin[],
) {
  const owners = kindOwners(plugins);
  const items = moves.map((move, index) => {
    const { from, to } = move;
    const letter = (to ?? from)!;
    const kind = letter.segment?.kind ?? "text";
    const phase: Phase = !to ? "exit" : from ? "persist" : "enter";
    const owner = owners.get(kind);
    const hookFor = (p: AnyPlugin) =>
      p.animate?.[kind]?.[phase] ??
      (owner === p ? p.kinds?.[kind]?.[phase] : undefined);
    const plugin = plugins.find(hookFor);
    const slot =
      owner?.kinds?.[kind]?.slot ||
      plugins.some((p) => p.animate?.[kind]?.slot);
    const box = draw(root, letter, true);
    box.style.transformOrigin = "center";
    box.setAttribute("torph-kind", kind);
    box.setAttribute("torph-item", "");
    box.setAttribute("torph-moving", "");
    box.toggleAttribute("torph-exiting", !to);
    box.toggleAttribute("torph-slot", !!slot);
    const mover = slot ? document.createElement("span") : box;
    if (letter.gap?.includes("\n")) box.before(document.createElement("br"));
    if (slot) {
      box.style.paddingBlock = box.style.marginBlock = "0px";
      mover.style.verticalAlign = "top";
      mover.textContent = letter.text;
      box.replaceChildren(mover);
    }
    const source = (from ?? to)!.rect,
      dest = letter.rect;
    const delta = { x: source.x - dest.x, y: source.y - dest.y };
    return {
      box,
      mover,
      letter,
      move,
      index,
      kind,
      phase,
      plugin,
      hook: plugin && hookFor(plugin),
      delta,
      source,
      dest,
    };
  });
  boxIds(items.map((i) => i.letter)).forEach((id, i) =>
    items[i]!.box.setAttribute("torph-id", id),
  );
  return items;
}

type Item = ReturnType<typeof layout>[number];

function runs(order: Item[], phase: "enter" | "exit") {
  const result: Item[][] = [];
  let run: Item[] = [];
  for (const item of order) {
    if (item.phase !== phase || item.letter.gap?.includes("\n")) run = [];
    if (item.phase !== phase) continue;
    if (!run.length) result.push(run);
    run.push(item);
  }
  return result;
}

// WebKit rounds neighbouring ranges outwards. A planner needs the advance, not the overlap.
function widths(items: Item[], side: "from" | "to") {
  const values = new Map<Item, number>();
  for (const [i, item] of items.entries()) {
    const rect = item.move[side]!.rect;
    const next = items[i + 1]?.move[side]?.rect;
    const advance =
      next && next.y === rect.y && next.x > rect.x
        ? next.x - rect.x
        : rect.width;
    values.set(item, Math.min(rect.width, advance));
  }
  return values;
}

function pairReplacements(before: Item[], after: Item[]) {
  const pairs = new Map<HTMLElement, HTMLElement>();
  const exits = new Map<HTMLElement | undefined, HTMLElement[]>();
  let anchor: HTMLElement | undefined;
  for (const item of before) {
    if (item.move.to) anchor = item.box;
    else {
      const row = exits.get(anchor) ?? [];
      row.push(item.box);
      exits.set(anchor, row);
    }
  }
  anchor = undefined;
  for (const item of after) {
    if (item.move.from) anchor = item.box;
    else {
      const prior = exits.get(anchor)?.shift();
      if (prior) pairs.set(prior, item.box).set(item.box, prior);
    }
  }
  return pairs;
}

function finite(animation: Animation) {
  return Number.isFinite(animation.effect?.getComputedTiming().endTime);
}

function playback(animations: Set<Animation>, signal: AbortSignal) {
  const waiting: Promise<unknown>[] = [];
  const wait = (motion: Motion, leaving?: HTMLElement[]) => {
    if (Array.isArray(motion)) {
      for (const a of motion) animations.add(a);
      if (!leaving) return;
      motion = Promise.allSettled(motion.filter(finite).map((a) => a.finished));
    }
    if (!motion && !leaving) return;
    const done = Promise.resolve(motion).then(
      () => leaving?.forEach((box) => box.remove()),
      (error) => {
        if (!signal.aborted && error?.name !== "AbortError") throw error;
      },
    );
    waiting.push(done);
  };
  const animate: MotionContext<unknown>["animate"] = (el, frames, options) => {
    const animation = el.animate(frames, options);
    if (signal.aborted) animation.cancel();
    else animations.add(animation);
    return animation;
  };
  return { waiting, wait, animate };
}

export function playPlugins(
  root: HTMLElement,
  before: Letter[],
  after: Letter[],
  targets: HTMLElement[],
  plugins: readonly AnyPlugin[],
  locale: Intl.LocalesArgument,
  duration: number,
  ease: string,
  signal: AbortSignal,
  animations: Set<Animation>,
): { boxes: Boxes; done: Promise<unknown> } | undefined {
  const { moves, change, tween } = identify(
    before,
    after,
    plugins,
    locale,
    duration,
  );
  root.setAttribute("torph-root", "");
  const states = new Map<AnyPlugin, unknown>();
  addStyles(plugins.flatMap((p) => p.css ?? []));
  signal.addEventListener("abort", removeStyles, { once: true });
  const style = getComputedStyle(targets[0]!);
  for (const p of plugins) {
    if (p.teardown && !states.has(p))
      signal.addEventListener("abort", () => p.teardown!(root), { once: true });
    states.set(p, p.read ? p.read(root, style, change) : p.idle);
  }
  for (const p of plugins) p.prepare?.(root, states.get(p));

  const items = layout(root, moves, plugins);
  const sizes = items.map((i) => bounds(i.mover));
  if (sizes.some((r) => !r.height)) return;
  const lineHeight = Math.min(
    ...items.map((i) => Math.min(i.dest.height, i.source.height)),
  );
  const line = { height: lineHeight, clear: lineHeight * 1.3 };
  const ordered = items
    .filter((i) => i.move.from)
    .sort((a, b) => a.move.from!.order - b.move.from!.order);
  const next = items.filter((i) => i.move.to);
  const pairs = pairReplacements(ordered, next);
  const included = new Set<HTMLElement>();
  const planners = (plugins as readonly Planner[]).filter((p) => p.plan);
  if (planners.length) {
    const oldWidths = widths(ordered, "from"),
      newWidths = widths(next, "to");
    for (const p of planners) {
      const paths = next
        .filter((i) => i.move.from && i.plugin === p)
        .map((i) => ({
          box: i.box,
          kind: i.kind,
          width: Math.min(oldWidths.get(i)!, newWidths.get(i)!),
          from: i.source,
          to: i.dest,
        }));
      if (paths.length)
        p.plan!(paths, {
          line,
          ease,
          state: states.get(p),
          include: (box) => included.add(box),
        });
    }
  }

  const { waiting, wait, animate } = playback(animations, signal);
  const base = { duration, ease, signal, animate, line };
  const timing: KeyframeAnimationOptions = {
    duration,
    easing: ease,
    fill: "both",
  };
  for (const [i, item] of items.entries()) {
    const { box, mover, source, dest, move } = item;
    const natural = sizes[i]!;
    box.style.left = `${dest.x - natural.x}px`;
    box.style.top = `${dest.y - natural.y}px`;
    // A separate ink layer lets a path own transform while the font size changes.
    if (source.height !== natural.height || dest.height !== natural.height) {
      const ink = document.createElement("span");
      ink.style.cssText = `display:inline-block;vertical-align:top;transform-origin:${natural.x}px ${natural.y}px`;
      if (mover !== box) {
        // Keep a rolling slot's one-line clip on the same scale as its contents.
        box.style.clipPath = "none";
        ink.style.height = "1lh";
        ink.style.clipPath = "inset(0 -100vw)";
        // The plugin’s direct-child styles now apply to the clip instead of the mover.
        mover.style.display = "inline-block";
        ink.append(mover);
      } else ink.textContent = box.textContent;
      box.replaceChildren(ink);
      animate(
        ink,
        [
          { scale: String(source.height / natural.height) },
          { scale: String(dest.height / natural.height) },
        ],
        timing,
      );
    }
    if (move.from && move.to) {
      const { from, to } = move;
      if (from.color !== to.color)
        animate(box, [{ color: from.color }, { color: to.color }], timing);
      if (from.opacity !== to.opacity)
        animate(
          box,
          [{ opacity: from.opacity }, { opacity: to.opacity }],
          timing,
        );
      if (from.face.fontWeight !== to.face.fontWeight)
        animate(
          box,
          [
            { fontWeight: from.face.fontWeight },
            { fontWeight: to.face.fontWeight },
          ],
          timing,
        );
    }
    box.style.opacity = String(item.letter.opacity);
  }

  const claimed = new Map<
    Item,
    { index: number; arriving: number; leaving: number }
  >();

  const arriving = items.filter((i) => i.phase === "enter");
  const leaving = ordered.filter((i) => i.phase === "exit");
  for (const side of ["enter", "exit"] as const) {
    for (const run of runs(side === "enter" ? next : ordered, side)) {
      const parts = run.map(
        ({ box, letter }) =>
          letter.segment ?? {
            id: box.getAttribute("torph-id")!,
            string: letter.text,
          },
      );
      const p = plugins.find((p) => p.runs?.claim(parts, side));
      const hook = p?.runs?.[side];
      if (!hook || !p) continue;
      run.forEach((item, index) =>
        claimed.set(item, {
          index,
          arriving: side === "enter" ? run.length : 0,
          leaving: side === "exit" ? run.length : 0,
        }),
      );
      const boxes = run.map((i) => i.box);
      wait(
        hook(boxes, {
          ...base,
          state: states.get(p),
          rects: run.map((i) => i.dest),
          from: run.map(() => undefined),
        }),
        side === "exit" ? boxes : undefined,
      );
    }
  }

  const indices = { enter: 0, exit: 0, persist: 0 };
  const leaveAt = new Map(leaving.map((item, i) => [item, i]));
  for (const item of items) {
    const { box, mover, phase, kind, plugin, hook, delta, move } = item;
    const index = leaveAt.get(item) ?? indices[phase]++;
    const run = claimed.get(item);
    const height = parseFloat(item.letter.face.fontSize) || line.height;
    const ctx = {
      ...base,
      kind,
      mover,
      delta,
      index,
      run: !!run,
      was: move.from?.text,
      line: mover === box ? line : { height, clear: height * 1.3 },
      arriving: arriving.length,
      leaving: leaving.length,
      ...run,
      replaces: phase === "enter" ? pairs.get(box) : undefined,
      replacedBy: phase === "exit" ? pairs.get(box) : undefined,
    };
    const persist = phase === "persist";
    const moved = !!(delta.x || delta.y);
    if (
      persist &&
      !moved &&
      move.from?.text === move.to?.text &&
      !included.has(box)
    )
      continue;
    if (!run) {
      if (plugin && hook) {
        wait(
          hook(box, { ...ctx, state: states.get(plugin) }),
          phase === "exit" ? [box] : undefined,
        );
      } else if (!persist) {
        animate(
          box,
          phase === "enter"
            ? [{ opacity: 0 }, { opacity: item.letter.opacity }]
            : [{ opacity: item.letter.opacity }, { opacity: 0 }],
          timing,
        );
      }
    }
    for (const p of plugins) {
      for (const hook of [
        p.decorate?.[kind]?.[phase],
        p.decorate?.["*"]?.[phase],
      ]) {
        if (!hook) continue;
        wait(hook(box, { ...ctx, state: states.get(p) }));
      }
    }
  }

  // Include direct box.animate calls, copies and inner slot animations.
  const moving = new Set<Element>(included);
  for (const a of root.getAnimations({ subtree: true })) {
    const effect = a.effect as KeyframeEffect;
    if (
      effect.target &&
      !moving.has(effect.target) &&
      effect
        .getKeyframes()
        .some(
          (k) =>
            "translate" in k ||
            /(?:translate(?:3d|X|Y)?|matrix(?:3d)?)\(/i.test(
              String(k.transform),
            ),
        )
    )
      moving.add(effect.target);
    animations.add(a);
  }
  for (const { box, delta, phase } of items) {
    if (phase === "persist" && (delta.x || delta.y) && !moving.has(box))
      animate(
        box,
        [{ translate: `${delta.x}px ${delta.y}px` }, { translate: "none" }],
        timing,
      );
  }
  if (tween) {
    const mover = items[0]!.mover;
    const box = mover.firstElementChild ?? mover;
    box.textContent = change.from;
    waiting.push(
      new Promise<void>((resolve) => {
        const timers = tween.map(({ value, at }, index) =>
          setTimeout(() => {
            box.textContent = value;
            if (index === tween.length - 1) resolve();
          }, at),
        );
        signal.addEventListener(
          "abort",
          () => {
            timers.forEach(clearTimeout);
            resolve();
          },
          { once: true },
        );
      }),
    );
  }
  for (const el of targets)
    animate(el, [{ opacity: 0 }, { opacity: 0 }], timing);

  waiting.push(
    Promise.allSettled([...animations].filter(finite).map((a) => a.finished)),
  );
  const cancelled = new Promise<void>((resolve) =>
    signal.addEventListener("abort", () => resolve(), { once: true }),
  );
  return {
    boxes: items,
    done: Promise.race([Promise.all(waiting), cancelled]),
  };
}
