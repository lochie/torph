import { classic } from "../lib/text-morph/plugins";
import type { AnyPlugin } from "../lib/text-morph/plugin";
import { isNumericWord } from "../lib/text-morph/utils/number";
import type { Segment } from "../lib/utils/types";

const HOOKS = ["enter", "persist", "exit"] as const;
const warned = new Set<string>();

function warn(message: string) {
  if (warned.has(message)) return;
  warned.add(message);
  // eslint-disable-next-line no-console
  console.warn(`torph: ${message}`);
}

/** Warns when a plugin's motion is taken by one in front of it, or a figure has nothing to roll it. */
export function check(
  plugins: readonly AnyPlugin[],
  value: string,
  segments: Segment[],
) {
  const own = new Set(classic());
  // As the engine resolves a hook: a kind's last declarer moves it by `kinds`, the rest by `animate`.
  const owners = new Map<string, AnyPlugin>();
  for (const plugin of plugins)
    for (const kind of Object.keys(plugin.kinds ?? {}))
      owners.set(kind, plugin);
  const set = (plugin: AnyPlugin, kind: string) =>
    owners.get(kind) === plugin ? plugin.kinds?.[kind] : plugin.animate?.[kind];

  plugins.forEach((plugin, i) => {
    // classic()'s are there to be overridden.
    if (own.has(plugin)) return;
    const front = new Set<string>();
    const lost: string[] = [];
    const kinds = new Set([
      ...Object.keys(plugin.animate ?? {}),
      ...Object.keys(plugin.kinds ?? {}),
    ]);
    for (const kind of kinds)
      for (const hook of HOOKS) {
        if (!set(plugin, kind)?.[hook]) continue;
        const taker = plugins
          .slice(0, i)
          .find((other) => set(other, kind)?.[hook]);
        if (!taker) continue;
        front.add(`${taker.name}()`);
        lost.push(kind === "text" ? hook : `${kind} ${hook}`);
      }
    if (lost.length)
      warn(
        `${plugin.name}()'s ${lost.join(", ")} never run: ${[...front].join(", ")} in front of it moves that text first. List ${plugin.name}() earlier.`,
      );
  });

  if (plugins.some((plugin) => own.has(plugin) || plugin.whole || plugin.tween))
    return;
  const figure = value.split(/\s+/).find(isNumericWord);
  if (figure && !segments.some((segment) => segment.kind))
    warn(
      `nothing rolls "${figure}", so it changes as plain text. To keep torph's own look, add ...classic() after your plugins.`,
    );
}
