// @vitest-environment happy-dom
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { TextMorph } from "../index";

const pending = new Map<number, FrameRequestCallback>();
const instances: TextMorph[] = [];
let serial = 0;
function mount() {
  const element = document.createElement("span");
  document.body.append(element);
  const morph = new TextMorph({ element, disabled: true });
  instances.push(morph);
  return { element, morph };
}
beforeEach(() => {
  vi.spyOn(document, "visibilityState", "get").mockReturnValue("visible");
  vi.stubGlobal("requestAnimationFrame", (fn: FrameRequestCallback) => {
    pending.set(serial, fn);
    return serial++;
  });
  vi.stubGlobal("cancelAnimationFrame", (id: number) => pending.delete(id));
});
afterEach(() => {
  for (const instance of instances) instance.destroy();
  instances.length = 0;
  pending.clear();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  document.body.replaceChildren();
});
async function advance() {
  for (const [id, fn] of [...pending]) {
    pending.delete(id);
    fn(performance.now());
  }
  await Promise.resolve();
}
it("batches across microtasks and retains the final cursor", async () => {
  const { morph, element } = mount();
  const queued = vi.spyOn(morph, "queue");
  for (let i = 0; i < 100; i++) {
    morph.updateOnFrame(i, i);
    await Promise.resolve();
  }
  expect(pending.size).toBe(1);
  expect(element.textContent).toBe("");
  await advance();
  expect(queued).toHaveBeenCalledExactlyOnceWith(99, 99);
  expect(element.textContent).toBe("99");
});
it("shares one callback and cancels individual instances", async () => {
  const a = mount(),
    b = mount();
  a.morph.updateOnFrame("one");
  b.morph.updateOnFrame("two");
  expect(pending.size).toBe(1);
  a.morph.destroy();
  await advance();
  expect(a.element.textContent).toBe("");
  expect(b.element.textContent).toBe("two");
});
it("does not resurrect a stale value after an immediate update", async () => {
  const { morph, element } = mount();
  morph.updateOnFrame("stale");
  morph.update("now");
  expect(element.textContent).toBe("now");
  expect(pending.size).toBe(0);
  await advance();
  expect(element.textContent).toBe("now");
});
it("respects a later queued update", async () => {
  const { morph, element } = mount();
  morph.updateOnFrame("stale");
  morph.queue("latest");
  await advance();
  expect(element.textContent).toBe("latest");
});
it("releases the callback on destroy", () => {
  const { morph } = mount();
  morph.updateOnFrame("later");
  morph.destroy();
  expect(pending.size).toBe(0);
});
it.each(["requestAnimationFrame", "cancelAnimationFrame"])(
  "uses a microtask without %s",
  async (missing) => {
    const { morph, element } = mount();
    vi.stubGlobal(missing, undefined);
    morph.updateOnFrame("stale");
    morph.updateOnFrame("latest");
    await Promise.resolve();
    expect(element.textContent).toBe("latest");
    expect(pending.size).toBe(0);
  },
);
it("drains when a pending frame loses visibility", async () => {
  const { morph, element } = mount();
  morph.updateOnFrame("last");
  vi.spyOn(document, "visibilityState", "get").mockReturnValue("hidden");
  document.dispatchEvent(new Event("visibilitychange"));
  await Promise.resolve();
  expect(element.textContent).toBe("last");
  expect(pending.size).toBe(0);
  morph.updateOnFrame("hidden");
  await Promise.resolve();
  expect(element.textContent).toBe("hidden");
  expect(pending.size).toBe(0);
});
it("keeps a follow-up submitted while rendering for the next frame", async () => {
  const { morph, element } = mount();
  const original = morph.step.bind(morph);
  vi.spyOn(morph, "step").mockImplementationOnce(() => {
    morph.updateOnFrame("next");
    return original();
  });
  morph.updateOnFrame("first");
  await advance();
  expect(element.textContent).toBe("first");
  expect(pending.size).toBe(1);
  await advance();
  expect(element.textContent).toBe("next");
});

it("flushes every remaining label when one is superseded", async () => {
  const a = mount(),
    b = mount(),
    c = mount();
  a.morph.updateOnFrame("first");
  b.morph.updateOnFrame("stale");
  c.morph.updateOnFrame("third");
  b.morph.update("second");
  expect(pending.size).toBe(1);
  expect(a.element.textContent).toBe("");
  await advance();
  expect([a, b, c].map(({ element }) => element.textContent)).toEqual([
    "first",
    "second",
    "third",
  ]);
  expect(pending.size).toBe(0);
});
