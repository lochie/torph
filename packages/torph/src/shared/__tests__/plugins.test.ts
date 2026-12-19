// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import { createSharedText } from "..";
import { measure } from "../letters";
import { boxIds, identify } from "../identity";
import { caseless } from "../../plugins/caseless";
import { odometer } from "../../plugins/odometer";
import { countup } from "../../plugins/countup";
import { rows } from "../../plugins/rows";
import { words } from "../../plugins/words";
import { tokens } from "../../plugins/tokens";
import { scale } from "../../lib/text-morph/plugins";
import type { AnyPlugin } from "../../lib/text-morph/plugin";

function label(text: string) {
  const el = document.body.appendChild(document.createElement("span"));
  el.textContent = text;
  return el;
}
function layout() {
  vi.spyOn(Range.prototype, "getBoundingClientRect").mockImplementation(
    () => new DOMRect(10, 20, 10, 20),
  );
}
function trip(before: string[], after: string[], ...plugins: AnyPlugin[]) {
  layout();
  return identify(
    measure(before.map(label), "en"),
    measure(after.map(label), "en"),
    plugins,
    "en",
    400,
  );
}
afterEach(() => {
  vi.restoreAllMocks();
  document.body.replaceChildren();
});

describe("Shared Text plugin identities", () => {
  it("folds equal letters across independent labels", () => {
    const { moves, change } = trip(["aB", "a"], ["AA", "b"], caseless());
    expect(change).toEqual({ from: "aB\na", to: "AA\nb" });
    expect(moves.map((m) => m.from?.order)).toEqual([0, 2, 1]);
  });
  it("lets a whole-value plugin match rows by key", () => {
    const { moves } = trip(
      ["A1", "B2"],
      ["B3", "A4"],
      rows({ key: (line) => line[0]! }),
    );
    expect(moves.map((m) => m.from?.text)).toEqual(["B2", "A1"]);
    expect(moves[0]?.to?.segment?.kind).toBe("row");
  });
  it("keeps a wheel's old value at the same decimal place", () => {
    const { moves } = trip(["18"], ["129"], odometer());
    expect(moves.map((m) => m.from?.text)).toEqual([undefined, "1", "8"]);
    expect(moves.map((m) => m.to?.segment?.kind)).toEqual(
      Array(3).fill("wheel-up"),
    );
  });
  it("keeps words as one moving box", () => {
    const { moves } = trip(["blue bird"], ["bird song"], words());
    expect(moves.map((m) => m.to?.text)).toEqual(["bird", "song", undefined]);
    expect(moves[0]?.from?.text).toBe("bird");
  });
  it("allows a plugin to split identifiers", () => {
    const { moves } = trip(["getUserName"], ["getUserEmail"], tokens());
    expect(moves[1]?.from?.text).toBe("User");
    expect(moves[1]?.to?.text).toBe("User");
  });
  it("schedules intermediate values for one contiguous label", () => {
    const { moves, tween } = trip(["100"], ["200"], countup());
    expect(moves).toHaveLength(1);
    expect(tween?.at(-1)?.value).toBe("200");
  });
  it("keeps the original units if a plugin tries to merge separate components", () => {
    const { moves } = trip(["AB", "CD"], ["AC", "DB"], {
      name: "single",
      whole: (value, { id }) => [{ id: id(), string: value }],
    });
    expect(moves.map((m) => m.from?.text)).toEqual(["A", "C", "D", "B"]);
  });
  it("keeps unique box IDs even for repeated unclaimed letters", () => {
    const { moves } = trip(["ABAC"], ["BAAB"], scale());
    const ids = boxIds(moves.map((m) => (m.from ?? m.to)!));
    expect(new Set(ids).size).toBe(moves.length);
  });
  it("does not run hooks when a transition is disabled", async () => {
    layout();
    const read = vi.fn();
    const shared = createSharedText({ plugins: [{ name: "custom", read }] });
    shared.capture("id", label("before"));
    expect(await shared.play("id", label("after"), { disabled: true })).toBe(
      false,
    );
    expect(read).not.toHaveBeenCalled();
    shared.destroy();
  });
  it("releases the layer and stylesheet on a failed plugin", async () => {
    layout();
    const teardown = vi.fn();
    const shared = createSharedText({
      plugins: [
        {
          name: "broken",
          teardown,
          prepare() {
            throw Error("broken");
          },
        },
      ],
    });
    shared.capture("id", label("before"));
    await expect(shared.play("id", label("after"))).rejects.toThrow("broken");
    expect(teardown).toHaveBeenCalledOnce();
    expect(
      document.querySelector("[torph-shared],style[data-torph]"),
    ).toBeNull();
    shared.destroy();
  });
});
