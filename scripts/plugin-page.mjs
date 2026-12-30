// Serialized by Playwright and run in the test document.
export async function install({ names, legacy, strict }) {
  const { TextMorph, scheduleFrame } = await import("torph");
  const factories = {};
  for (const name of names) {
    const plugin = await import("/plugins/" + name + "/index.mjs");
    const key = name.replace(/-([a-z])/g, (_, s) => s.toUpperCase());
    if (typeof plugin[key] !== "function") throw Error("No factory: " + name);
    factories[name] = plugin[key];
  }
  const native = requestAnimationFrame.bind(window);
  const cancel = cancelAnimationFrame.bind(window);
  const next = () => new Promise(native);
  const pending = new Set();
  let callbacks = 0,
    peak = 0;
  window.requestAnimationFrame = (fn) => {
    const id = native((t) => {
      pending.delete(id);
      callbacks++;
      fn(t);
    });
    pending.add(id);
    peak = Math.max(peak, pending.size);
    return id;
  };
  window.cancelAnimationFrame = (id) => {
    pending.delete(id);
    cancel(id);
  };
  const inputs = {
    tokens: ["getUserName", "getUserEmail"],
    rows: ["Blue\nSky", "Sky\nRain"],
    caseless: ["Hello", "HELLO!"],
    words: ["Cold day", "Warm day"],
    syntax: ["let a = 1", "const a = 2"],
    equation: ["2x + 4 = 10", "2x = 6"],
    "glyph-morph": ["COLD", "GOLD"],
    avoid: ["ABCD", "CDAB"],
    portal: ["08:00", "09:15"],
  };
  const fixtures = (caseName) => {
    const [name, variant] = caseName.split(":");
    const [from, to] =
      inputs[name] ??
      (["countup", "odometer", "trend", "slot", "flap"].includes(name)
        ? ["129", "431"]
        : ["DREAM", "MADE!"]);
    const options = variant
      ? {
          [["portal", "magnetic", "avoid"].includes(name) ? "mode" : "variant"]:
            variant,
        }
      : {};
    if (name === "choreography" && factories.flock)
      Object.assign(options, {
        enter: factories.hinge?.(),
        persist: factories.flock({ seed: 11 }),
        exit: factories.domino?.(),
      });
    const plugin = factories[name](options);
    return { from, to, plugin };
  };
  function mount({ plugin, from }) {
    const row = document.createElement("section");
    const element = document.createElement("span");
    row.append(element);
    document.body.append(row);
    const morph = new TextMorph({ element, plugins: [plugin] });
    morph.update(from);
    return { morph, element, row };
  }
  const clean = (items) => {
    for (const { morph, row } of items) {
      morph.destroy();
      row.remove();
    }
  };
  function check(condition, message) {
    if (!condition) throw Error(message);
  }
  const text = (el) =>
    el.querySelector("[torph-sr]")?.textContent ?? el.textContent;
  window.mixed = async () => {
    const selected = [
      "scramble",
      "glyph-morph",
      "magnetic",
      "magnetic:repel",
    ].filter((n) => factories[n.split(":")[0]]);
    if (!selected.length) return null;
    const items = Array.from({ length: 16 }, (_, i) => {
      const name = selected[i % selected.length];
      const spec = fixtures(name);
      const item = mount(spec);
      item.row.style.cssText = "margin:0;height:40px";
      return { ...item, name, ...spec };
    });
    try {
      await next();
      callbacks = peak = 0;
      const pointers = items.filter((i) => i.name.startsWith("magnetic"));
      const positions = pointers.map(({ element }) =>
        element.getBoundingClientRect(),
      );
      const labels = items.filter((i) => !i.name.startsWith("magnetic"));
      for (let step = 0; step < 4; step++) {
        for (const { morph, from, to } of labels)
          morph.queue(step % 2 ? from : to);
        await Promise.resolve();
        for (let i = 0; i < 6; i++) {
          pointers.forEach(({ element }, j) => {
            const r = positions[j];
            element.dispatchEvent(
              new PointerEvent("pointermove", {
                isPrimary: true,
                clientX: r.left - 4 - i,
                clientY: r.top + 10,
              }),
            );
          });
          await next();
        }
      }
      const result = { selected, callbacks, peak };
      if (scheduleFrame && !legacy && strict)
        check(peak === 1, "mixed queue peak " + peak);
      check(
        pointers.every(({ element }) =>
          element
            .querySelector("[torph-item]")
            ?.style.getPropertyValue("--torph-magnetic-offset"),
        ),
        "mixed pointer",
      );
      for (const { morph, from, to } of labels) {
        if (morph.updateOnFrame) morph.updateOnFrame(to);
        morph.update(from);
      }
      await new Promise((resolve) => setTimeout(resolve, 700));
      check(
        labels.every(({ element, from }) => text(element) === from),
        "mixed stale update",
      );
      check(
        !pending.size &&
          !document.querySelector("[torph-exiting], [torph-item] svg"),
        "mixed cleanup",
      );
      return result;
    } finally {
      clean(items);
      await next();
      check(!pending.size, "mixed teardown");
    }
  };
  window.testCase = async (name, reduced) => {
    const spec = fixtures(name);
    const { from, to } = spec;
    const items = [mount(spec), mount(spec)];
    const frames = [];
    let animations = 0;
    callbacks = peak = 0;
    try {
      if (reduced) {
        for (const { morph } of items) morph.update(to);
        await next();
        check(
          items.every(({ element }) => element.textContent === to),
          "reduced text",
        );
        check(
          !document.getAnimations().length && !pending.size,
          "reduced animation",
        );
        return;
      }
      if (name.startsWith("magnetic")) {
        await next();
        for (const { element } of items) {
          const r = element.getBoundingClientRect();
          for (let i = 0; i < 20; i++)
            element.dispatchEvent(
              new PointerEvent("pointermove", {
                isPrimary: true,
                clientX: r.left - 6,
                clientY: r.top + 10,
              }),
            );
        }
        await next();
        for (const { element } of items) {
          const offset = element
            .querySelector("[torph-item]")
            ?.style.getPropertyValue("--torph-magnetic-offset");
          check(
            name.includes("repel")
              ? parseFloat(offset) > 0
              : parseFloat(offset) < 0,
            "pointer direction " + offset,
          );
        }
      }
      let last = await next();
      const sample = async () => {
        const t = await next();
        frames.push(t - last);
        last = t;
      };
      const start = performance.now();
      for (const { morph } of items) morph.update(to);
      void document.body.offsetWidth;
      const updateMs = performance.now() - start;
      for (let i = 0; i < 4; i++) {
        await sample();
        animations = Math.max(animations, document.getAnimations().length);
      }
      if (name.startsWith("glyph-morph"))
        check(
          items.every(({ element }) => element.querySelector("svg path[d]")),
          "missing SVG",
        );
      for (const { morph } of items) morph.update(from);
      await sample();
      for (const { morph } of items) {
        if (morph.updateOnFrame) {
          for (let i = 0; i < 100; i++) morph.updateOnFrame(i % 2 ? to : from);
        } else morph.queue(to);
      }
      await sample();
      const deadline = performance.now() + 4500;
      do {
        await sample();
        const busy = document
          .getAnimations()
          .some((a) => a.playState === "running" || a.playState === "paused");
        if (
          !busy &&
          !pending.size &&
          !document.querySelector("[torph-exiting]") &&
          items.every(
            ({ element }) =>
              text(element) === to &&
              (spec.plugin.boxes?.(to) ||
                element.querySelector("[torph-text]")),
          )
        )
          break;
        check(
          performance.now() < deadline,
          "did not settle: " +
            items.map(({ element }) => text(element)).join("|"),
        );
      } while (true);
      for (const { element } of items) {
        check(
          !element.querySelector("svg path, [torph-exiting]"),
          "stale overlay",
        );
        const visible = element.querySelector("[torph-text]");
        if (visible) {
          // Torph draws each line break with a br, which textContent omits.
          const value = Array.from(visible.childNodes, (node) =>
            node.nodeName === "BR" ? "\n" : node.textContent,
          ).join("");
          check(value === to, "visible text " + JSON.stringify({ value, to }));
        } else check(element.querySelector("[torph-item]"), "no visible boxes");
      }
      if (strict && scheduleFrame && !legacy)
        check(peak <= 1, "multiple pending frames: " + peak);
      check(animations > 0, "missing animation");
      const stats = { updateMs, animations, callbacks, peak, frames };
      for (const { morph } of items) morph.update(from);
      return stats;
    } finally {
      clean(items);
      await next();
      await next();
      check(!pending.size && !document.getAnimations().length, "teardown");
    }
  };
}
