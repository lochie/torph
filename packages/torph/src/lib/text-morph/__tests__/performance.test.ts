// @vitest-environment happy-dom
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { measureBoxes } from "../../utils/flip";
import { releaseAnimations, snapshotAnimations } from "../../utils/animate";
import { TextMorph } from "../index";
import { fade, groups, scale } from "../plugins";
import { animateEnterOrPersist } from "../utils/animate";
import { ATTR_EXITING, ATTR_ID, ATTR_SR } from "../../utils/constants";

// happy-dom rejects a cancelled animation's `finished` for real, where a browser leaves it handled.
beforeAll(() => {
  const original = Element.prototype.animate;
  Element.prototype.animate = function (
    this: Element,
    keyframes: unknown,
    options: unknown,
  ) {
    const animation = original.call(this, keyframes as never, options as never);
    animation.finished?.catch(() => {});
    return animation;
  } as typeof Element.prototype.animate;
});

const mounted: TextMorph[] = [];
afterEach(() => {
  mounted.forEach((morph) => morph.destroy());
  mounted.length = 0;
  vi.restoreAllMocks();
  document.body.replaceChildren();
});

describe("engine work budgets", () => {
  it("replaces an element whose ID now belongs to a different tag", () => {
    const element = document.createElement("span");
    document.body.append(element);
    const morph = new TextMorph({
      element,
      respectReducedMotion: false,
      plugins: [groups(), fade(), scale()],
    });
    mounted.push(morph);
    morph.update("newline-1");
    morph.update("a\nb");
    const live = Array.from(element.children).filter(
      (child) =>
        !child.hasAttribute(ATTR_SR) && !child.hasAttribute(ATTR_EXITING),
    );
    expect(
      live
        .map((child) => (child.tagName === "BR" ? "\n" : child.textContent))
        .join(""),
    ).toBe("a\nb");
    expect(
      live.filter((child) => child.getAttribute(ATTR_ID) === "newline-1"),
    ).toHaveLength(1);
  });

  it("drops a digit's slide box when its element is reused as plain text", () => {
    const element = document.createElement("span");
    document.body.append(element);
    const morph = new TextMorph({ element, respectReducedMotion: false });
    mounted.push(morph);
    morph.update("12");
    morph.update("12px");
    const live = Array.from(element.children).filter(
      (child) =>
        !child.hasAttribute(ATTR_SR) && !child.hasAttribute(ATTR_EXITING),
    );
    expect(live.map((child) => child.textContent).join("")).toBe("12px");
    expect(live.filter((child) => child.firstElementChild)).toHaveLength(0);
  });

  it("renders the initial value without reading layout or creating animations", () => {
    const element = document.createElement("span");
    element.textContent = "server placeholder";
    document.body.append(element);
    const morph = new TextMorph({ element, respectReducedMotion: false });
    mounted.push(morph);
    const rect = vi.spyOn(Element.prototype, "getBoundingClientRect");
    const style = vi.spyOn(globalThis, "getComputedStyle");
    const animate = vi.spyOn(Element.prototype, "animate");
    morph.update("Total\n$1,234");
    expect(element.querySelector(`[${ATTR_SR}]`)?.textContent).toBe(
      "Total\n$1,234",
    );
    expect(element.querySelectorAll("br")).toHaveLength(1);
    expect(element.textContent).not.toContain("server placeholder");
    expect(rect).not.toHaveBeenCalled();
    expect(style).not.toHaveBeenCalled();
    expect(animate).not.toHaveBeenCalled();
  });

  it("does not animate stationary, fully opaque text", () => {
    const element = document.createElement("span");
    document.body.append(element);
    const animate = vi.spyOn(element, "animate");
    animateEnterOrPersist(element, {
      deltaX: 0,
      deltaY: 0,
      isNew: false,
      duration: 180,
      ease: "linear",
    });
    expect(animate).not.toHaveBeenCalled();
  });

  it("keeps unchanged text nodes attached when an interrupting morph changes another part", () => {
    const element = document.createElement("span");
    document.body.append(element);
    const morph = new TextMorph({ element, respectReducedMotion: false });
    mounted.push(morph);
    morph.update("You have 9 unread messages");
    // At rest the value is one run of text; the boxes this reuses exist only mid-morph.
    morph.update("You have 10 unread messages");
    // Left alone by every morph here, so it is a run: one box holding the words.
    const word = Array.from(element.querySelectorAll("[torph-item]")).find(
      (child) => child.textContent?.includes("unread"),
    )!;
    const id = word.getAttribute(ATTR_ID);
    const textNode = word.firstChild;
    const observer = new MutationObserver(() => {});
    observer.observe(element, { childList: true, subtree: true });
    morph.update("You have 11 unread messages");
    const records = observer.takeRecords();
    observer.disconnect();
    expect(word.firstChild).toBe(textNode);
    expect(word.parentElement).toBe(element);
    expect(word.hasAttribute(ATTR_EXITING)).toBe(false);
    expect(word.getAttribute(ATTR_ID)).toBe(id);
    expect(
      records.some((record) => Array.from(record.removedNodes).includes(word)),
    ).toBe(false);
  });

  it("reads running animations once per update, not once per item", () => {
    const element = document.createElement("span");
    document.body.append(element);
    const morph = new TextMorph({ element, respectReducedMotion: false });
    mounted.push(morph);
    morph.update("the quick brown fox jumps over the lazy dog");
    morph.update("the quick brown cat jumps over the lazy dog");
    const reads = vi.spyOn(Element.prototype, "getAnimations");
    morph.update("the quick brown cat leaps over the lazy dog");
    expect(reads).toHaveBeenCalledTimes(1);
    expect(reads).toHaveBeenCalledWith({ subtree: true });
  });

  it("lets an arriving animation go once it ends, rather than hold its last frame", () => {
    const element = document.createElement("span");
    document.body.append(element);
    const morph = new TextMorph({ element, respectReducedMotion: false });
    mounted.push(morph);
    morph.update("12 apples");
    const animate = vi.spyOn(Element.prototype, "animate");
    morph.update("13 pears and plums");
    const arriving = animate.mock.calls.filter(
      ([, options], i) =>
        !(animate.mock.contexts[i] as Element).closest(`[${ATTR_EXITING}]`) &&
        (animate.mock.contexts[i] as Element) !== element &&
        typeof options === "object",
    );
    expect(arriving.length).toBeGreaterThan(0);
    // Every one ends where the element rests, so a `both` fill would only linger.
    for (const [, options] of arriving) {
      expect((options as KeyframeAnimationOptions).fill).toBe("backwards");
    }
  });
  it("does not read styles for boxes already exiting on the previous update", () => {
    const element = document.createElement("span");
    const exit = document.createElement("span");
    exit.setAttribute(ATTR_EXITING, "");
    const live = document.createElement("span");
    element.append(exit, live);
    const items = [live, exit].map(
      (target) => ({ effect: { target } }) as unknown as Animation,
    );
    vi.spyOn(element, "getAnimations").mockReturnValue(items);
    const style = vi.spyOn(globalThis, "getComputedStyle");
    try {
      const where = snapshotAnimations(element);
      expect(where.has(live)).toBe(true);
      expect(where.has(exit)).toBe(false);
      expect(style).not.toHaveBeenCalledWith(exit);
    } finally {
      releaseAnimations();
      vi.mocked(element.getAnimations).mockRestore();
    }
  });

  it("uses the position already read for a visible box and falls back for missing entries", () => {
    const element = document.createElement("span");
    const a = document.createElement("span");
    const b = document.createElement("span");
    element.append(a, b);
    const style = vi.spyOn(globalThis, "getComputedStyle");
    measureBoxes(
      element,
      [a, b],
      undefined,
      new Map([[a, { tx: 1, ty: 0, opacity: 1 }]]),
    );
    expect(style).toHaveBeenCalledTimes(1);
    expect(style.mock.calls[0]![0]).toBe(b);
  });
});
