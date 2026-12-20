import { it, describe, expect } from "vitest";
import { equation } from "../equation";
import type { Segment } from "../../lib/text-morph/plugin";
function steps() {
  let previous: Segment[] = [];
  let serial = 0;
  const plugin = equation();
  return (value: string) => {
    previous = plugin.whole!(value, {
      previous,
      locale: "en",
      id: () => String(serial++),
    })!;
    expect(previous.map((t) => t.string).join("")).toBe(value);
    expect(new Set(previous.map((t) => t.id)).size).toBe(previous.length);
    return previous;
  };
}
describe("equation", () => {
  it("takes the same coefficient below the bar and keeps x", () => {
    const update = steps();
    const first = update("2x + 4 = 10");
    const next = update("2x = 10 − 4");
    expect(next.at(-1)?.id).toBe(first[5]?.id);
    expect(next.find((p) => p.string === "−")?.id).toBe(first[3]?.id);
    update("2x = 6");
    const fraction = update("x = 6/2");
    expect(fraction.at(-1)).toMatchObject({
      kind: "eq-bottom",
      id: first[0]?.id,
    });
    expect(update("x = 3")[0]?.id).toBe(first[1]?.id);
  });
  it("reserves identical digits on each side before crossing", () => {
    const update = steps();
    const first = update("3x + 3 = 3");
    expect(update("3x = 3").at(-1)?.id).toBe(first.at(-1)?.id);
  });
  it("keeps spaces, decimals and two adjacent fractions", () => {
    const row = steps()("α = 1 / 2 + 3.5/7");
    expect(row.filter((t) => t.kind === "eq-bar")).toHaveLength(2);
    expect(row[0]?.kind).toBe("eq-variable");
  });
  it("carries a denominator across the equality as one factor", () => {
    const update = steps();
    const before = update("(x² − 9)/(x − 3) = 8");
    expect(before[0]).toMatchObject({ kind: "eq-top", string: "(x² − 9)" });
    expect(before[2]).toMatchObject({ kind: "eq-bottom", string: "(x − 3)" });
    expect(update("x² − 9 = 8(x − 3)").at(-1)).toMatchObject({
      kind: "eq-group",
      id: before[2]?.id,
    });
  });
  it("moves an entire radical expression into the numerator", () => {
    const update = steps();
    const first = update("2ax = (−b ± √(b² − 4ac))");
    const next = update("x = (−b ± √(b² − 4ac))/(2a)");
    expect(next.at(-3)).toMatchObject({ kind: "eq-top", id: first.at(-1)?.id });
    expect(next.at(-1)?.kind).toBe("eq-bottom");
  });
  it("keeps the approach condition under a limit beside a fraction", () => {
    const row = steps()("lim(h→0) ((x + h)² − x²)/h");
    expect(row.map((t) => t.kind)).toEqual([
      "eq-limit",
      "eq-bound",
      "eq-space",
      "eq-top",
      "eq-bar",
      "eq-bottom",
    ]);
  });
  it("keeps divisions inside roots and incomplete input readable", () => {
    const update = steps();
    expect(update("√(A/π)").some((p) => p.kind === "eq-bar")).toBe(true);
    expect(update("√(b² − 4ac)")[1]?.kind).toBe("eq-radicand");
    expect(update("y = 1/(x+1").some((p) => p.kind === "eq-bar")).toBe(false);
    expect(update("x²/2")[0]?.kind).toBe("eq-top");
  });
});
