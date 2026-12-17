import { describe, expect, it, vi } from "vitest";
import { hinge } from "../hinge";
import type { Segment } from "../../index";

const plugin = hinge();
let serial = 0;
const cells = (text: string, previous: Segment[] = []) =>
  plugin.whole!(text, { previous, locale: "en", id: () => String(serial++) })!;

describe("hinge", () => {
  it("defaults to smooth and preserves explicit overrides", () => {
    expect(
      hinge({ variant: "smooth", bounce: 0, stagger: 0, lighting: false }).key,
    ).toBe(plugin.key);
    const mechanical = hinge({ variant: "mechanical" });
    expect(mechanical.key).not.toBe(plugin.key);
    expect(mechanical.key).toBe(
      hinge({
        variant: "mechanical",
        stagger: 0.045,
        bounce: 0.6,
        lighting: true,
      }).key,
    );
    expect(
      hinge({ variant: "mechanical", stagger: 0, bounce: 0, lighting: false })
        .key,
    ).not.toBe(plugin.key);
  });
  it("keeps places across punctuation and word boundaries", () => {
    const before = cells("GATE 09:59");
    const after = cells("GATE 10:00", before);
    expect(after.map((s) => s.id)).toEqual(before.map((s) => s.id));
    expect(
      after
        .filter((s, i) => s.string !== before[i]?.string)
        .map((s) => s.string),
    ).toEqual(["1", "0", "0", "0"]);
  });
  it("keeps compound glyphs on one hinge", () => {
    expect(cells("👩‍🚀e\u0301🇯🇵").map((s) => s.string)).toEqual([
      "👩‍🚀",
      "e\u0301",
      "🇯🇵",
    ]);
  });
  it("allocates only new places and never reuses a dropped place", () => {
    const before = cells("AAA");
    const short = cells("B", before);
    const long = cells("AAAA", short);
    expect(long[0]?.id).toBe(before[0]?.id);
    expect(new Set([...before, ...long].map((s) => s.id)).size).toBe(6);
    expect(cells("", long)).toEqual([]);
  });
  it("does not reuse layout placeholders or convert breaks into cells", () => {
    const placeholder = { id: "empty", string: "\u200b" };
    expect(cells("A", [placeholder])[0]?.id).not.toBe(placeholder.id);
    const before = cells("A\nB");
    const after = cells("AB\n", before);
    expect(after[0]?.id).toBe(before[0]?.id);
    expect(after[1]?.id).not.toBe(before[1]?.id);
    expect(after[2]?.id).not.toBe(before[2]?.id);
    const actual = cells("\u200b");
    expect(cells("A", actual)[0]?.id).toBe(actual[0]?.id);
  });
  it("keeps a callback's key stable until it is replaced", () => {
    const onClick = vi.fn();
    const key = hinge({ onClick }).key;
    expect(hinge({ onClick }).key).toBe(key);
    expect(hinge({ onClick: vi.fn() }).key).not.toBe(key);
    expect(plugin.key).not.toBe(key);
  });
  it("keeps surrogate pairs intact without Intl.Segmenter", () => {
    vi.stubGlobal("Intl", { Segmenter: undefined });
    try {
      expect(cells("📍 A").map((s) => s.string)).toEqual(["📍", "\u00a0", "A"]);
    } finally {
      vi.unstubAllGlobals();
    }
  });
  it("caps turn counts and distinguishes lighting settings", () => {
    expect(hinge({ flips: 99 }).key).toBe(hinge({ flips: 6 }).key);
    expect(hinge({ flips: NaN }).key).toBe(plugin.key);
    expect(hinge({ lighting: true }).key).not.toBe(plugin.key);
  });
});
