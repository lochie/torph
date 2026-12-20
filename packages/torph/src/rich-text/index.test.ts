// @vitest-environment happy-dom
import { afterEach, expect, it, vi } from "vitest";
import { createRichText, type RichTextPart } from "./index";

const guide = {
  key: "g",
  text: "guide",
  tag: "a",
  href: "https://torph.lochie.me/docs",
} as const;
const read = { key: "r", text: "Read" };
const fresh = { key: "n", tag: "strong", text: "new" } as const;
const el = document.createElement("p");
afterEach(() => el.remove());

it("preserves native links and their listeners when reordered", () => {
  document.body.append(el);
  const rich = createRichText(el, { disabled: true });
  rich.update([read, guide]);
  const a = el.querySelector("a")!;
  const click = vi.fn((event: Event) => event.preventDefault());
  a.addEventListener("click", click);
  a.focus();
  rich.update([guide, fresh, read]);
  expect(el.querySelector("a")).toBe(a);
  expect(document.activeElement).toBe(a);
  expect(el.textContent).toBe("guide new Read");
  a.click();
  expect(click).toHaveBeenCalledOnce();
  rich.destroy();
});

it("orders both sides around the same focused anchor", () => {
  document.body.append(el);
  const rich = createRichText(el, { duration: 0 });
  rich.update([fresh, read, guide]);
  const link = el.querySelector("a")!;
  link.focus();
  for (const parts of [
    [read, guide, fresh],
    [fresh, guide, read],
    [guide, read, fresh],
    [fresh, read, guide],
    [guide],
  ]) {
    rich.update(parts);
    expect(el.textContent).toBe(parts.map((p) => p.text).join(" "));
    expect(document.activeElement).toBe(link);
  }
  rich.destroy();
});
it("changes semantic elements and preserves adjacent punctuation", () => {
  const rich = createRichText(el);
  rich.update([read, fresh, guide]);
  rich.update([
    { ...read, tag: "em" },
    guide,
    { key: "period", text: ".", spaceBefore: false },
  ]);
  expect(el.querySelector("em")?.textContent).toBe("Read");
  expect(el.querySelector("strong")).toBeNull();
  expect(el.textContent).toBe("Read guide.");
  rich.update([]);
  expect(el.childNodes).toHaveLength(0);
  rich.destroy();
});
it("renders untrusted text literally", () => {
  const rich = createRichText(el);
  const text = '<img src=x onerror="alert(1)">';
  rich.update([{ key: "test", tag: "code", text }]);
  expect(el.querySelector("img")).toBeNull();
  expect(el.textContent).toBe(text);
  rich.destroy();
});
it.each([
  [read, read],
  [{ ...read, tag: "script" }],
  [{ ...guide, href: "java\nscript:alert(1)" }],
  [{ ...guide, href: "data:text/html,test" }],
] as unknown as RichTextPart[][])(
  "rejects an invalid update before touching the DOM",
  (...parts) => {
    const rich = createRichText(el);
    rich.update([read]);
    expect(() => rich.update(parts)).toThrow();
    expect(el.textContent).toBe("Read");
    rich.destroy();
  },
);
it("leaves readable content after teardown", () => {
  const rich = createRichText(el);
  rich.update([guide]);
  rich.destroy();
  rich.destroy();
  rich.update([fresh]);
  expect(el.textContent).toBe("guide");
});

it("attaches sentence endings to the current word and keeps them outside a link", () => {
  const rich = createRichText(el);
  const period = { key: "stop", text: ".", spaceBefore: false };
  const quote = { key: "quote", text: "”", spaceBefore: false };
  rich.update([read, guide, period, quote]);
  const link = el.querySelector("a")!;
  expect(link.textContent).toBe("guide");
  expect(link.parentElement!.textContent).toBe("guide.”");
  rich.update([guide, read, period]);
  expect(el.textContent).toBe("guide Read.");
  expect(link.parentElement!.textContent).toBe("guide");
  expect(el.lastElementChild!.textContent).toBe("Read.");
  rich.destroy();
});

it("retains the selected text node when its semantic tag changes", () => {
  const rich = createRichText(el);
  rich.update([read]);
  const text = el.firstElementChild!.firstChild!.firstChild;
  for (const tag of ["em", "strong", "span"] as const) {
    rich.update([{ ...read, tag }]);
    expect(el.firstElementChild!.firstChild!.nodeName).toBe(tag.toUpperCase());
    expect(el.firstElementChild!.firstChild!.firstChild).toBe(text);
  }
  rich.destroy();
});

it("skips exit copies for disabled or zero-duration motion", () => {
  document.body.append(el);
  for (const options of [{ disabled: true }, { duration: 0 }]) {
    const rich = createRichText(el, { exit: "fade", ...options });
    rich.update([read, guide]);
    rich.update([read]);
    expect(el.textContent).toBe("Read");
    expect(document.querySelector("[torph-rich-exit]")).toBeNull();
    rich.destroy();
  }
});

it("fades inert text only and removes stale copies on interruption", async () => {
  document.body.append(el);
  const rich = createRichText(el, { exit: "fade", duration: 500 });
  const layer = () => document.querySelector<HTMLElement>("[torph-rich-exit]");
  const period = { key: "dot", text: ".", spaceBefore: false };
  const rect = vi
    .spyOn(HTMLElement.prototype, "getBoundingClientRect")
    .mockReturnValue(new DOMRect(10, 20, 45, 24));
  try {
    rich.update([guide, period]);
    rich.update([]);
    expect(el.textContent).toBe("");
    expect(layer()?.textContent).toBe("guide.");
    expect(layer()?.inert).toBe(true);
    expect(layer()?.getAttribute("aria-hidden")).toBe("true");
    expect(layer()?.querySelector("a")).toBeNull();
    rich.update([fresh]);
    expect(layer()).toBeNull();
    rich.update([]);
    await Promise.resolve();
    expect(layer()?.textContent).toBe("new");
    window.dispatchEvent(new Event("scroll"));
    expect(layer()).toBeNull();
    rich.update([guide]);
    rich.update([]);
    expect(layer()).not.toBeNull();
  } finally {
    rich.destroy();
    rect.mockRestore();
  }
  expect(layer()).toBeNull();
});
