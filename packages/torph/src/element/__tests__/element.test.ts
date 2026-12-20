// @vitest-environment happy-dom
import { afterEach, expect, it, vi } from "vitest";
import { defineTextMorph } from "../index";

defineTextMorph();

const label = (el: HTMLElement) => el.querySelector("[torph-sr]")?.textContent;

function mount(value: string | number) {
  const el = document.createElement("torph-text");
  el.value = value;
  document.body.append(el);
  return el;
}

afterEach(() => {
  document.body.replaceChildren();
});

it("registers once and uses light DOM fallback text", async () => {
  const existing = customElements.get("torph-text");
  defineTextMorph();
  expect(customElements.get("torph-text")).toBe(existing);
  const el = document.createElement("torph-text");
  el.textContent = "ONE";
  document.body.append(el);
  await Promise.resolve();
  expect(el.value).toBe("ONE");
  expect(label(el)).toBe("ONE");
});

it("updates numbers with the current locale and resets removed options", async () => {
  const el = mount(1200);
  el.options = { locale: "en", decimals: 2 };
  await Promise.resolve();
  expect(label(el)).toBe("1,200.00");
  el.options = {};
  el.value = 123;
  await Promise.resolve();
  expect(label(el)).toBe("123");
});

it("batches value changes and supports clearing the attribute", async () => {
  const el = mount("ONE");
  const start = vi.fn();
  el.addEventListener("torph-start", start);
  await Promise.resolve();
  el.setAttribute("value", "TWO");
  el.setAttribute("value", "THREE");
  await Promise.resolve();
  expect(start).toHaveBeenCalledTimes(1);
  expect(label(el)).toBe("THREE");
  el.removeAttribute("value");
  await Promise.resolve();
  expect(el.value).toBe("");
  expect(label(el)).toBe("");
});

it("uses plain text while disabled and never parses markup", async () => {
  const el = document.createElement("torph-text");
  el.toggleAttribute("disabled", true);
  el.value = "<b>hello</b>";
  document.body.append(el);
  await Promise.resolve();
  expect(el.textContent).toBe("<b>hello</b>");
  expect(el.children).toHaveLength(0);
  el.removeAttribute("disabled");
  el.value = "READY";
  await Promise.resolve();
  expect(label(el)).toBe("READY");
});

it("replaces plugins, drops pending work and resumes with the latest value", async () => {
  const teardown = vi.fn();
  const el = mount("ONE");
  el.plugins = [{ name: "test", teardown }];
  await Promise.resolve();
  el.plugins = undefined;
  expect(teardown).toHaveBeenCalledOnce();
  el.value = "TWO";
  el.remove();
  await Promise.resolve();
  expect(el.hasAttribute("torph-root")).toBe(false);
  el.value = "THREE";
  document.body.append(el);
  await Promise.resolve();
  expect(label(el)).toBe("THREE");
});

it("preserves properties set before the observed HTML attributes are delivered", async () => {
  const el = document.createElement("torph-text");
  Object.defineProperty(el, "value", {
    value: 1234,
    writable: true,
    configurable: true,
  });
  el.setAttribute("value", "old");
  el.options = { decimals: 2 };
  document.body.append(el);
  await Promise.resolve();
  expect(label(el)).toBe("1,234.00");
});

it("honors a repeated attribute after a property write", async () => {
  const el = mount("A");
  el.setAttribute("value", "A");
  await Promise.resolve();
  el.value = "B";
  el.setAttribute("value", "A");
  await Promise.resolve();
  expect(el.value).toBe("A");
});

it("keeps a queued clear when plugins change in the same task", async () => {
  const el = mount("A");
  el.toggleAttribute("disabled", true);
  await Promise.resolve();
  expect(el.textContent).toBe("A");
  el.value = "";
  el.plugins = [];
  await Promise.resolve();
  expect(el.textContent).toBe("");
  el.value = "B";
  await Promise.resolve();
  expect(el.textContent).toBe("B");
});
