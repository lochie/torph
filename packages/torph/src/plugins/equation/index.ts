import { trajectory, type EquationMotion } from "./motion";
import type {
  AnyPlugin,
  HookSet,
  Segment,
  TorphPlugin,
  WholeContext,
} from "../../lib/text-morph/plugin";

export type EquationOptions = {
  variant?: EquationMotion;
  /** Optional text plugin for writing new symbols and erasing removed ones. */
  pen?: AnyPlugin;
};
const roles = [
  "symbol",
  "variable",
  "equals",
  "top",
  "bar",
  "bottom",
  "space",
  "group",
  "radicand",
  "limit",
  "bound",
];
const css = `
[torph-root]:has(>[torph-kind^="eq-"]){
 display:inline-grid; grid-template-rows:auto min-content auto; grid-auto-flow:column;
 grid-auto-columns:max-content; align-items:center; justify-content:start;
}
[torph-kind^="eq-"]{white-space:pre; text-align:center}
[torph-kind^="eq-"]:not([torph-exiting]){
 grid-row:span 3; width:auto!important;
}
[torph-kind="eq-variable"]{font-style:italic; color:var(--torph-variable,inherit)}
[torph-kind="eq-group"],[torph-kind="eq-radicand"]{color:var(--torph-variable,inherit)}
[torph-kind="eq-radicand"]{text-decoration:overline; text-decoration-thickness:.045em}
[torph-kind="eq-equals"]{color:var(--torph-equals,inherit)}
:is([torph-kind="eq-top"],[torph-kind="eq-bottom"],[torph-kind="eq-bar"]):not([torph-exiting]){
 grid-row:span 1; justify-self:stretch;
}
[torph-kind="eq-top"],[torph-kind="eq-bottom"]{font-size:.77em; padding:.09em .15em;line-height:1.04}
[torph-kind="eq-limit"]:not([torph-exiting]){grid-row:span 2;align-self:end;line-height:1}
[torph-kind="eq-bound"]:not([torph-exiting]){grid-row:span 1;align-self:start;font-size:.55em;line-height:1.2}
[torph-kind="eq-bottom"]{color:var(--torph-denominator,inherit)}
[torph-kind="eq-top"]{align-self:end}
[torph-kind="eq-bottom"]{align-self:start}
[torph-kind="eq-bar"]{font-size:0;height:var(--torph-rule,2px);background:currentColor;overflow:hidden}
`;

const atom = /^(?:(?:\d+(?:[.,]\d+)?|\p{L}\p{M}*)[⁰¹²³⁴⁵⁶⁷⁸⁹]*|\(.+\))$/u;

// Keep balanced factors intact when they cross a fraction bar or change sides.
function termsOf(value: string) {
  const tokens =
    value.match(
      /lim(?=\()|(?:\d+(?:[.,]\d+)?|\p{L}\p{M}*)[⁰¹²³⁴⁵⁶⁷⁸⁹]*|[ \t]*\/[ \t]*|[ \t]+|[\s\S]/gu,
    ) ?? [];
  const terms: string[] = [];
  let depth = 0,
    start = 0;
  for (const token of tokens) {
    if (token === "(" && depth++ === 0) start = terms.length;
    terms.push(token);
    if (token === ")" && depth > 0 && --depth === 0) {
      const group = terms.slice(start);
      // A division inside parentheses still needs its own row for each operand.
      if (!group.some((t) => t.trim() === "/")) {
        terms.length = start;
        terms.push(group.join(""));
      }
    }
  }
  return terms;
}

function parts(value: string) {
  const terms = termsOf(value);
  const out: Omit<Segment, "id">[] = [];
  for (let i = 0; i < terms.length; i++) {
    const string = terms[i]!;
    if (string === "lim" && terms[i + 1]?.includes("→")) {
      out.push(
        { string, kind: "eq-limit" },
        { string: terms[++i]!, kind: "eq-bound" },
      );
    } else if (
      atom.test(string) &&
      terms[i + 1]?.trim() === "/" &&
      atom.test(terms[i + 2] ?? "")
    ) {
      out.push(
        { string, kind: "eq-top" },
        { string: terms[++i]!, kind: "eq-bar" },
        { string: terms[++i]!, kind: "eq-bottom" },
      );
    } else {
      let role = "symbol";
      if (!string.trim()) role = "space";
      else if (string === "=") role = "equals";
      else if (terms[i - 1] === "√" && atom.test(string)) role = "radicand";
      else if (string.startsWith("(") && string.endsWith(")")) role = "group";
      else if (/^\p{L}/u.test(string)) role = "variable";
      out.push({ string, kind: "eq-" + role });
    }
  }
  return out;
}

function match(value: string, { previous, id }: WholeContext): Segment[] {
  const next = parts(value);
  const kept = new Map<number, string>();
  const used = new Set<string>();
  // Match on the same side of '=' first, then let a term cross it.
  for (const local of [true, false]) {
    const pool = new Map<string, string[]>();
    let side = 0;
    for (const p of previous) {
      if (p.string === "=") side++;
      if (used.has(p.id)) continue;
      const k = (local ? side + "|" : "") + p.string;
      const bucket = pool.get(k);
      if (bucket) bucket.push(p.id);
      else pool.set(k, [p.id]);
    }
    for (const bucket of pool.values()) bucket.reverse();
    side = 0;
    next.forEach((p, i) => {
      if (p.string === "=") side++;
      if (kept.has(i)) return;
      const old = pool.get((local ? side + "|" : "") + p.string)?.pop();
      if (old) {
        kept.set(i, old);
        used.add(old);
      }
    });
  }
  const signs = previous
    .filter((p) => !used.has(p.id) && /^[+−-]$/.test(p.string))
    .reverse();
  return next.map((p, i) => ({
    ...p,
    id:
      kept.get(i) ??
      (/^[+−-]$/.test(p.string) ? signs.pop()?.id : undefined) ??
      id(),
  }));
}

/** Render supplied algebra steps. Group a compound numerator or denominator with parentheses. */
export function equation({
  variant = "glide",
  pen,
}: EquationOptions = {}): TorphPlugin {
  const balance = variant === "balance";
  const simplify = variant === "simplify";
  const hooks: HookSet<unknown> = {
    enter(box, ctx) {
      if (ctx.kind === "eq-space") return [];
      const bar = ctx.kind === "eq-bar";
      const write = pen?.animate?.text?.enter;
      if (!bar && write) return write(box, ctx);
      const delay = ctx.duration * (simplify ? 0.48 : bar ? 0.16 : 0.22);
      const start = bar
        ? "scaleX(0)"
        : simplify
          ? "scale(.3)"
          : balance
            ? "translateY(-.55em)"
            : "translateY(.12em)";
      return [
        ctx.animate(
          box,
          [
            { opacity: 0, transform: start },
            { opacity: 1, transform: "none" },
          ],
          {
            delay,
            duration: ctx.duration - delay,
            easing: ctx.ease,
            fill: "backwards",
          },
        ),
      ];
    },
    exit(box, ctx) {
      if (ctx.kind === "eq-space") return [];
      const bar = ctx.kind === "eq-bar";
      const erase = pen?.animate?.text?.exit;
      if (!bar && erase) return erase(box, ctx);
      const end = bar
        ? "scaleX(0)"
        : simplify
          ? "scale(.2)"
          : balance
            ? "translateY(.55em)"
            : "translateY(-.12em)";
      return [
        ctx.animate(
          box,
          [
            { opacity: 1, transform: "none" },
            { opacity: 0, transform: end },
          ],
          {
            duration: ctx.duration * (simplify ? 0.5 : 0.32),
            easing: ctx.ease,
            fill: "both",
          },
        ),
      ];
    },
    persist(
      box,
      { kind, animate, delta: { x, y }, line, duration, ease, was },
    ) {
      if (kind === "eq-space") return [];
      const frames = trajectory(variant, x, y, line.height);
      if (was !== undefined && was !== box.textContent) {
        frames[0]!.transform += " rotate(-90deg) scale(.5)";
      }
      return [animate(box, frames, { duration, easing: ease })];
    },
  };
  return {
    name: "equation",
    key: JSON.stringify([variant, pen?.name, pen?.key]),
    boxes: () => true,
    whole(value, ctx) {
      return value.includes("\n") ? null : match(value, ctx);
    },
    css: css + (pen?.css ?? ""),
    read: pen?.read,
    teardown: pen?.teardown,
    kinds: Object.fromEntries(roles.map((role) => ["eq-" + role, hooks])),
  };
}
