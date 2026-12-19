import { classic } from "../../lib/text-morph/plugins";
import type {
  AnyPlugin,
  Hooks,
  KindSpec,
  Motion,
  RunHooks,
  TorphPlugin,
} from "../../lib/text-morph/plugin";

export type ChoreographyOptions = {
  enter?: AnyPlugin;
  /** Owns segmentation, matching and route planning. */
  persist?: AnyPlugin;
  exit?: AnyPlugin;
  /** Only decoration hooks run, alongside the selected motion. */
  decorate?: AnyPlugin | readonly AnyPlugin[];
};

type States = Map<AnyPlugin, unknown>;
const phases = ["enter", "persist", "exit"] as const;

function runHook(
  plugin: AnyPlugin,
  side: "enter" | "exit",
): RunHooks<States>[typeof side] {
  const hook = plugin.runs?.[side];
  if (hook)
    return (boxes, ctx) =>
      hook(boxes, { ...ctx, state: ctx.state.get(plugin) });
}

// Planning is optional in versions of Torph without coordinated paths.
function planner(plugin: AnyPlugin) {
  type Plan = (paths: unknown, ctx: { state: unknown }) => void;
  const plan = (plugin as { plan?: Plan }).plan;
  if (!plan) return {};
  return {
    plan: (paths: unknown, ctx: { state: States }) =>
      plan(paths, { ...ctx, state: ctx.state.get(plugin) }),
  };
}

function decorations(plugins: readonly AnyPlugin[]) {
  const result: NonNullable<TorphPlugin<States>["decorate"]> = {};
  const kinds = new Set(plugins.flatMap((p) => Object.keys(p.decorate ?? {})));
  for (const kind of kinds) {
    const hooks: Partial<Hooks<States>> = {};
    for (const phase of phases) {
      const selected = plugins.filter((p) => p.decorate?.[kind]?.[phase]);
      if (!selected.length) continue;
      hooks[phase] = (box, ctx) => {
        const motions = selected.map((p) =>
          p.decorate![kind]![phase]!(box, {
            ...ctx,
            state: ctx.state.get(p),
          }),
        );
        return combine(motions);
      };
    }
    result[kind] = hooks;
  }
  return result;
}

function combine(motions: Motion[]): Motion {
  const animations: Animation[] = [];
  const promises: Promise<unknown>[] = [];
  for (const motion of motions) {
    if (Array.isArray(motion)) {
      for (const animation of motion) {
        if (animation.effect?.getComputedTiming().endTime !== Infinity)
          animations.push(animation);
      }
    } else if (motion) promises.push(motion);
  }
  if (!promises.length) return animations;
  if (animations.length)
    promises.push(Promise.allSettled(animations.map((a) => a.finished)));
  if (promises.length === 1) return promises[0];
  return Promise.allSettled(promises).then((results) => {
    const failure = results.find((r) => r.status === "rejected");
    if (failure) throw failure.reason;
  });
}

/** Choose one motion for each phase of a single Torph morph. */
export function choreography({
  enter = classic(),
  persist = classic(),
  exit = classic(),
  decorate = [],
}: ChoreographyOptions = {}): TorphPlugin<States> {
  const decorators = [
    ...new Set(Array.isArray(decorate) ? decorate : [decorate]),
  ] as AnyPlugin[];
  const byPhase = { enter, persist, exit };
  const plugins = [...new Set([enter, persist, exit, ...decorators])];
  const kinds: Record<string, KindSpec<States>> = {};
  const animate: Record<string, KindSpec<States>> = {};
  const names = new Set([
    ...phases.flatMap((phase) => Object.keys(byPhase[phase].kinds ?? {})),
    ...phases.flatMap((phase) => Object.keys(byPhase[phase].animate ?? {})),
    "text",
  ]);
  for (const kind of names) {
    const own = persist.kinds?.[kind];
    const spec: KindSpec<States> = {};
    const inks = new Set<string>();
    for (const phase of phases) {
      const chosen = byPhase[phase];
      const override = chosen.animate?.[kind];
      const declared = chosen.kinds?.[kind];
      // A mask applies to the whole box even when a phase leaves motion to the engine.
      for (const shape of [override, declared]) {
        if (shape?.slot) spec.slot = true;
        if (shape?.ink) inks.add(shape.ink);
      }
      const source = override?.[phase] ? override : declared;
      const plugin = source?.[phase] ? chosen : persist;
      const owner = source?.[phase] ? source : persist.kinds?.[kind];
      const hook = owner?.[phase];
      if (!hook) continue;
      spec[phase] = (box, ctx) =>
        hook(box, { ...ctx, state: ctx.state.get(plugin) });
    }
    if (inks.size) spec.ink = [...inks].join("");
    if (own) kinds[kind] = spec;
    if (!own || kind === "text") animate[kind] = spec;
  }
  return {
    ...persist,
    ...planner(persist),
    name: "choreography",
    key: JSON.stringify(
      [enter, persist, exit, ...decorators].map((p) => [
        p.name,
        p.key,
        plugins.indexOf(p),
      ]),
    ),
    ease: undefined,
    letters: phases.some((phase) => byPhase[phase].letters),
    linger: exit.linger,
    kinds,
    animate,
    runs: {
      claim: (parts, side) => byPhase[side].runs?.claim(parts, side) ?? false,
      enter: runHook(enter, "enter"),
      exit: runHook(exit, "exit"),
    },
    decorate: decorations(decorators),
    css:
      [...new Set(plugins.map((p) => p.css).filter(Boolean))].join("\n") ||
      undefined,
    idle: new Map(plugins.map((p) => [p, p.idle])),
    read(root, style, change) {
      return new Map(
        plugins.map((p) => [p, p.read ? p.read(root, style, change) : p.idle]),
      );
    },
    prepare(root, states) {
      for (const p of plugins) p.prepare?.(root, states.get(p));
    },
    teardown(root) {
      for (const p of plugins) {
        try {
          p.teardown?.(root);
        } catch (error) {
          // A faulty child must not prevent the engine from releasing the root and styles.
          if (typeof reportError === "function") reportError(error);
          else
            queueMicrotask(() => {
              throw error;
            });
        }
      }
    },
  };
}
