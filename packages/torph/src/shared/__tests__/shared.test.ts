// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import { createSharedText } from "../index";
import { match, measure } from "../letters";

const shared = createSharedText();
const label = (text: string) => {
  const node = document.body.appendChild(document.createElement("span"));
  node.textContent = text;
  return node;
};
const layout = () =>
  vi
    .spyOn(Range.prototype, "getBoundingClientRect")
    .mockImplementation(() => new DOMRect(30, 40, 12, 16));

afterEach(() => {
  shared.destroy();
  document.body.replaceChildren();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe("Shared Text", () => {
  it("takes repeated letters once, in component order", () => {
    layout();
    const before = measure([label("AA"), label("AB")], "en");
    const after = measure([label("BA"), label("AAA")], "en");
    expect(before).toHaveLength(4);
    const moves = match(before, after);
    expect(moves.map((m) => before.indexOf(m.from!))).toEqual([3, 0, 1, 2, -1]);
    expect(match(after, before).filter((m) => !m.to)).toHaveLength(1);
  });
  it("reads only the visible copy of a Torph label and keeps graphemes intact", () => {
    layout();
    const el = label("");
    el.innerHTML = "<span torph-sr>Ignore</span><span torph-text>👩‍💻 á</span>";
    expect(measure([el], "en").map((g) => g.text)).toEqual(["👩‍💻", "á"]);
  });
  it("consumes a capture once, even when the target is missing", async () => {
    layout();
    shared.capture("card", label("before"));
    expect(await shared.play("card", null)).toBe(false);
    expect(await shared.play("card", label("after"))).toBe(false);
    expect(document.querySelector("[torph-shared]")).toBeNull();
  });
  it("lets a source unmount and releases just the cancelled flight", async () => {
    layout();
    const source = label("both");
    shared.capture("one", source);
    shared.capture("two", source);
    source.remove();
    const target = label("both");
    target.style.color = "red";
    const first = shared.play("one", target);
    const second = shared.play("two", label("other"));
    const layers = () =>
      document.querySelectorAll('[torph-shared][aria-hidden="true"]');
    expect(layers()).toHaveLength(2);
    shared.cancel("one");
    expect(layers()).toHaveLength(1);
    shared.destroy();
    expect(layers()).toHaveLength(0);
    expect(await Promise.all([first, second])).toEqual([false, false]);
    expect(target.textContent).toBe("both");
    expect(target.style.opacity).toBe("");
  });
  it("skips empty, oversized and detached labels", () => {
    layout();
    const el = label("detached");
    el.remove();
    for (const node of [el, label(" "), label("x".repeat(129))])
      expect(measure([node], "en")).toEqual([]);
  });
  it("leaves a stationary group alone", async () => {
    layout();
    const el = label("same");
    shared.capture("id", el);
    expect(await shared.play("id", el)).toBe(false);
    expect(document.querySelector("[torph-shared]")).toBeNull();
  });
  it("expires unused measurements", async () => {
    vi.useFakeTimers();
    layout();
    shared.capture("late", label("before"));
    vi.advanceTimersByTime(2001);
    expect(await shared.play("late", label("after"))).toBe(false);
  });
  it("preserves nested styles, joined scripts and inherited opacity", () => {
    layout();
    const el = label("");
    el.style.opacity = "0.5";
    el.innerHTML = '<strong style="opacity:0.4">Hi</strong> مرحبا';
    const result = measure([el], "en");
    expect(result.map((l) => l.text)).toEqual(["H", "i", "مرحبا"]);
    expect(result.map((l) => l.opacity)).toEqual([0.2, 0.2, 0.5]);
  });
  it("groups a word or a whole label on request", () => {
    layout();
    const el = label("two words");
    expect(measure([el], "en", "word").map((l) => l.text)).toEqual([
      "two",
      "words",
    ]);
    expect(measure([el], "en", "label").map((l) => l.text)).toEqual([
      "two words",
    ]);
  });
  it("skips a hidden or partially supported group as a whole", () => {
    layout();
    const el = label("hidden");
    el.style.display = "none";
    expect(measure([label("visible"), el], "en")).toEqual([]);
    el.style.cssText = "";
    el.append(document.createElement("img"));
    expect(measure([el], "en")).toEqual([]);
  });
  it("merges repeated ids, keeps other ids separate and ignores outside labels", async () => {
    layout();
    const root = label("");
    const tpl = (id: string, text: string) =>
      `<span data-shared-id="${id}">${text}</span>`;
    label("outside").dataset.sharedId = "title";
    root.innerHTML = tpl("title", "A") + tpl("title", "B") + tpl("price", "C");
    const done = shared.transition(root, () => {
      root.innerHTML = tpl("price", "C") + tpl("title", "BA");
      root.style.color = "red";
    });
    const layers = document.querySelectorAll("[torph-shared]");
    expect([...layers].map((el) => el.textContent)).toEqual(["BA", "C"]);
    shared.destroy();
    expect(await done).toBe(false);
  });
  it("measures all destinations and overlays before the first animation", async () => {
    const read = layout();
    const animations = vi.spyOn(Element.prototype, "animate");
    const a = label("A"),
      b = label("B");
    a.dataset.sharedId = "a";
    b.dataset.sharedId = "b";
    const done = shared.transition(document, () => {
      a.style.color = b.style.color = "blue";
    });
    expect(read.mock.invocationCallOrder.at(-1)).toBeLessThan(
      animations.mock.invocationCallOrder[0]!,
    );
    shared.destroy();
    expect(await done).toBe(false);
  });
  it("does not consume a newer capture when an old route resumes", async () => {
    layout();
    const el = label("first");
    el.dataset.sharedId = "id";
    let resolve!: () => void;
    const stale = shared.transition(
      document,
      () =>
        new Promise<void>((r) => {
          resolve = r;
        }),
    );
    el.textContent = "second";
    shared.capture("id", el);
    resolve();
    expect(await stale).toBe(false);
    const latest = shared.play("id", label("next"));
    expect(document.querySelector("[torph-shared]")).not.toBeNull();
    shared.cancel("id");
    expect(await latest).toBe(false);
  });
  it("releases a failed navigation and propagates the original error", async () => {
    layout();
    const el = label("first");
    el.dataset.sharedId = "id";
    await expect(
      shared.transition(document, async () => {
        throw Error("offline");
      }),
    ).rejects.toThrow("offline");
    expect(await shared.play("id", el)).toBe(false);
  });
  it("still renders once with animations disabled or duration is zero", async () => {
    const read = layout();
    label("label").dataset.sharedId = "id";
    const render = vi.fn();
    expect(await shared.transition(document, render, { disabled: true })).toBe(
      false,
    );
    vi.spyOn(Element.prototype, "animate").mockImplementation(() => {
      throw Error("unexpected animation");
    });
    expect(await shared.transition(document, render, { duration: 0 })).toBe(
      false,
    );
    expect(render).toHaveBeenCalledTimes(2);
    expect(read).not.toHaveBeenCalled();
  });
  it("skips source measurement under reduced motion and honors explicit overrides", async () => {
    const read = layout();
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    vi.spyOn(media, "matches", "get").mockReturnValue(true);
    vi.spyOn(window, "matchMedia").mockReturnValue(media);
    const el = label("before");
    el.dataset.sharedId = "id";
    const render = vi.fn(() => {
      el.textContent += "!";
    });
    expect(await shared.transition(document, render)).toBe(false);
    expect(render).toHaveBeenCalledOnce();
    expect(read).not.toHaveBeenCalled();
    const done = shared.transition(document, render, {
      respectReducedMotion: false,
    });
    expect(read).toHaveBeenCalled();
    shared.destroy();
    expect(await done).toBe(false);
  });
  it("cancels a running group on a disabled update", async () => {
    const read = layout();
    const el = label("before");
    el.dataset.sharedId = "id";
    const active = shared.transition(document, () => {
      el.textContent = "after";
    });
    expect(document.querySelector("[torph-shared]")).not.toBeNull();
    read.mockClear();
    expect(
      await shared.transition(
        document,
        () => {
          el.textContent = "clear";
        },
        { disabled: true },
      ),
    ).toBe(false);
    expect(read).not.toHaveBeenCalled();
    expect(document.querySelector("[torph-shared]")).toBeNull();
    expect(await active).toBe(false);
  });
  it("lets a trip override a disabled controller", async () => {
    layout();
    const scope = createSharedText({ disabled: true });
    const el = label("before");
    el.dataset.sharedId = "id";
    const done = scope.transition(
      document,
      () => {
        el.textContent = "after";
      },
      { disabled: false },
    );
    expect(document.querySelector("[torph-shared]")).not.toBeNull();
    scope.destroy();
    expect(await done).toBe(false);
  });
  it("skips a hidden sibling when discovering shared labels", async () => {
    layout();
    const el = label("before");
    const hidden = label("skip");
    el.dataset.sharedId = hidden.dataset.sharedId = "id";
    hidden.checkVisibility = () => false;
    const done = shared.transition(document, () => {
      el.textContent = "after";
    });
    expect(document.querySelector("[torph-shared]")?.textContent).not.toContain(
      "skip",
    );
    shared.destroy();
    expect(await done).toBe(false);
  });
  it("cancels the previous flight when two keys share a destination", async () => {
    layout();
    shared.capture("one", label("A"));
    shared.capture("two", label("B"));
    const target = label("C");
    const first = shared.play("one", target);
    const second = shared.play("two", target);
    expect(document.querySelectorAll("[torph-shared]")).toHaveLength(1);
    shared.destroy();
    expect(await Promise.all([first, second])).toEqual([false, false]);
  });
});
