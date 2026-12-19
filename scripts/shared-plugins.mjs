import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import { chromium, webkit } from "playwright";

const dist = new URL("../packages/torph/dist/", import.meta.url);
const modules = new Map([
  ["core", new URL("index.mjs", dist)],
  ["shared", new URL("shared/index.mjs", dist)],
]);
// Shared code is emitted as a separate module when multiple plugins import it.
for (const file of await readdir(dist))
  if (file.endsWith(".mjs")) modules.set(file, new URL(file, dist));
const names = (
  await readdir(new URL("plugins/", dist), { withFileTypes: true })
)
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name);
for (const name of names)
  modules.set(name, new URL(`plugins/${name}/index.mjs`, dist));
for (const name of ["weave", "flock"]) {
  const file = process.env[name.toUpperCase() + "_PATH"];
  if (file) {
    if (!names.includes(name)) names.push(name);
    modules.set(name, file);
  }
}
for (const engine of [chromium, webkit]) {
  const browser = await engine.launch({
    executablePath: process.env[engine.name().toUpperCase() + "_PATH"],
  });
  try {
    const page = await browser.newPage();
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.route("**/*", async (route) => {
      const name = new URL(route.request().url()).pathname.slice(1);
      if (!name)
        return route.fulfill({
          contentType: "text/html",
          body: `<!doctype html>
   <script type="importmap">{"imports":{"torph":"/core"}}</script>
   <style>body{font:30px/1.2 Arial;white-space:pre}section{margin:120px 190px}</style>
   <main></main>`,
        });
      if (!modules.has(name)) return route.abort();
      return route.fulfill({
        contentType: "text/javascript",
        body: await readFile(modules.get(name)),
      });
    });
    await page.goto("http://torph.test/");
    await page.evaluate(async (names) => {
      const { createSharedText } = await import("/shared");
      const core = await import("/core");
      const root = document.querySelector("main");
      const layer = () => document.querySelector("[torph-shared]");
      const draw = (text, detail = false) => {
        const el = document.createElement(detail ? "section" : "span");
        el.dataset.sharedId = "test";
        el.textContent = text;
        root.replaceChildren(el);
        return el;
      };
      const check = (ok, message) => {
        if (!ok) throw Error(message);
      };
      const make = {};
      for (const name of names) make[name] = (await import("/" + name))[name];
      for (const [from, to] of [
        ["9", "0"],
        ["0", "9"],
      ]) {
        const counter = createSharedText({
          plugins: [make.odometer({ trend: from === "9" ? "up" : "down" })],
          duration: 400,
          ease: "linear",
        });
        draw(from).style.fontSize = "16px";
        const done = counter.transition(root, () => {
          draw(to, true).style.fontSize = "24px";
        });
        const wheel = layer().querySelector("[torph-slot]");
        const strip = wheel.querySelector("span:not(:has(span))");
        for (const animation of layer().getAnimations({ subtree: true })) {
          animation.pause();
          animation.currentTime = 200;
        }
        const offset =
          wheel.getBoundingClientRect().top - strip.getBoundingClientRect().top;
        check(
          offset > 6 && offset < 14,
          "scaled wheel did not roll halfway: " + offset,
        );
        counter.destroy();
        check(!(await done) && !layer(), "scaled wheel cleanup");
      }
      const cases = {
        odometer: ["19", "42"],
        trend: ["1", "24"],
        countup: ["12", "81"],
        rows: ["Rain\nSnow", "Snow\nRain"],
        tokens: ["getUserName", "getUserEmail"],
        words: ["Big apple", "Small apple"],
        caseless: ["jazz", "JAZZ"],
        reveal: ["XXXX", "JAZZ"],
        flap: ["BOOK", "CAFE"],
        lookalike: ["BLUE", "GOLD"],
        weave: ["ABC", "CBA"],
        flock: ["ABC", "CBA"],
      };
      for (const name of names) {
        const [from, to] = cases[name] ?? ["ABCD", "CDYZ"];
        draw(from);
        const fx = make[name](
          name === "countup" ? { time: 150, steps: 5 } : undefined,
        );
        const shared = createSharedText({ duration: 95, plugins: [fx] });
        const done = shared.transition(root, () => {
          draw(to, true);
        });
        const overlay = layer();
        check(
          overlay?.inert && overlay.getAnimations({ subtree: true }).length,
          name + " has no animation",
        );
        const boxes = [...overlay.querySelectorAll("[torph-item]")];
        if (name === "odometer")
          check(
            overlay
              .querySelector('[torph-kind^="wheel-"] > span')
              ?.textContent.includes("\n"),
            "wheel",
          );
        if (name === "rows" || name === "roll")
          check(
            overlay.querySelector(
              '[torph-kind="' + (name === "roll" ? "face" : "row") + '"]',
            ),
            name + " whole",
          );
        if (name === "mask")
          check(overlay.querySelector("[torph-slot] > span"), "mask");
        if (name === "tokens")
          check(
            boxes.some((b) => b.textContent === "User"),
            "token",
          );
        if (name === "words")
          check(
            boxes.some((b) => b.textContent === "apple"),
            "word",
          );
        if (name === "countup")
          check(boxes.length === 1 && boxes[0].textContent === "12", "tween");
        if (name === "caseless") check(boxes.length === 4, "fold");
        if (name === "flock" || name === "weave")
          check(
            boxes.some((b) =>
              b
                .getAnimations()
                .some((a) => a.effect.getKeyframes().length > 10),
            ),
            name + " missing path",
          );
        check(await done, name + " cancelled");
        check(
          !layer() &&
            root.textContent === to &&
            getComputedStyle(root.firstChild).opacity === "1",
          name + " cleanup",
        );
        shared.destroy();
      }
      for (const coreFx of [
        core.classic(),
        core.groups(),
        core.fade(),
        core.scale(),
        core.numbers(),
      ]) {
        const numeric = coreFx.name === "numbers";
        draw(numeric ? "14" : "ABCDEF");
        const shared = createSharedText({ plugins: [coreFx], duration: 90 });
        const done = shared.transition(root, () => {
          draw(numeric ? "240" : "GHIJKL", true);
        });
        if (numeric)
          check(layer()?.querySelector("[torph-slot]"), "number slot");
        if (coreFx.name === "groups")
          check(
            layer()
              ?.querySelector("[torph-item]")
              .style.transformOrigin.includes("px"),
            "group origin",
          );
        check((await done) && !layer(), coreFx.name + " cleanup");
        shared.destroy();
      }
      const rotate = {
        name: "rotate",
        decorate: {
          text: {
            persist(box, ctx) {
              return [
                ctx.animate(
                  box,
                  [
                    { transform: "rotate(0deg)" },
                    { transform: "rotate(30deg)" },
                  ],
                  { duration: ctx.duration },
                ),
              ];
            },
          },
        },
      };
      for (const fx of [make.reveal(), rotate]) {
        const sample = createSharedText({
          duration: 900,
          ease: "linear",
          plugins: [fx],
        });
        const source = draw("X").getBoundingClientRect();
        const moving = sample.transition(root, () => {
          draw(fx === rotate ? "X" : "Y", true);
        });
        for (const animation of document.getAnimations()) {
          animation.pause();
          animation.currentTime = 0;
        }
        const start = layer()
          .querySelector("[torph-item]")
          .getBoundingClientRect();
        check(
          Math.abs(start.x - source.x) < 1,
          fx.name + " lost horizontal travel",
        );
        sample.destroy();
        check(!(await moving), "interrupted rotation");
      }
      const lower = {
        name: "lower",
        plan() {
          throw Error("losing planner ran");
        },
        animate: { text: { persist() {} } },
      };
      const first = { name: "first", animate: { text: { persist() {} } } };
      draw("A");
      const priority = createSharedText({
        duration: 100,
        plugins: [first, lower],
      });
      const trip = priority.transition(root, () => {
        draw("A", true);
      });
      check(
        layer()
          ?.querySelector("[torph-item]")
          .getAnimations()
          .some((a) => a.effect.getKeyframes().some((k) => "translate" in k)),
        "losing planner blocked fallback",
      );
      check(await trip, "priority completion");
      priority.destroy();

      const infinite = {
        name: "pulse",
        decorate: {
          text: {
            persist(box, ctx) {
              return [
                ctx.animate(box, [{ opacity: 1 }, { opacity: 0.6 }], {
                  duration: 50,
                  iterations: Infinity,
                }),
              ];
            },
          },
        },
      };
      draw("A");
      const pulse = createSharedText({ duration: 60, plugins: [infinite] });
      const completed = pulse.transition(root, () => {
        draw("A", true);
      });
      const timeout = new Promise((resolve) =>
        setTimeout(() => resolve(false), 1200),
      );
      check(
        (await Promise.race([completed, timeout])) &&
          !layer() &&
          !document.getAnimations().length,
        "infinite decorator blocked cleanup",
      );
      pulse.destroy();

      const counts = [];
      const record = (box, ctx) => {
        if (ctx.run)
          counts.push(
            [box.textContent, ctx.index, ctx.arriving, ctx.leaving].join(),
          );
      };
      const runs = {
        name: "runs",
        runs: {
          claim: () => true,
          enter() {},
          exit() {
            return Promise.resolve();
          },
        },
        decorate: { text: { enter: record, exit: record } },
      };
      draw("BAZ");
      const grouped = createSharedText({ duration: 500, plugins: [runs] });
      const running = grouped.transition(root, () => {
        draw("XAY", true);
      });
      check(
        counts.sort().join("|") === "B,0,0,1|X,0,1,0|Y,0,1,0|Z,0,0,1",
        "run counts " + counts,
      );
      await new Promise((resolve) => requestAnimationFrame(resolve));
      check(
        !layer().querySelector("[torph-exiting]"),
        "completed exit run stayed visible",
      );
      grouped.destroy();
      check(!(await running), "run cancellation");

      const calls = [];
      const custom = {
        name: "custom",
        css: "[torph-shared]{--custom:1}",
        read(el, style, change) {
          calls.push(change.from, change.to);
          return 123;
        },
        prepare(el, n) {
          check(n === 123, "state");
          calls.push("prepare");
        },
        animate: {
          text: {
            enter(box, ctx) {
              calls.push("enter");
              return [
                ctx.animate(box, [{ opacity: 0 }, { opacity: 1 }], {
                  duration: ctx.duration * 2,
                }),
              ];
            },
          },
        },
        decorate: {
          "*": {
            enter() {
              calls.push("*");
            },
          },
          text: {
            enter() {
              calls.push("text");
            },
          },
        },
        teardown() {
          calls.push("teardown");
        },
      };
      draw("AB");
      const shared = createSharedText({
        plugins: [custom, make.blur(), core.scale()],
        duration: 120,
      });
      const done = shared.transition(root, () => {
        draw("AC", true);
      });
      check(
        getComputedStyle(layer()).getPropertyValue("--custom") === "1",
        "css",
      );
      const c = [...layer().children].find((b) => b.textContent === "C");
      const frames = c.getAnimations().flatMap((a) => a.effect.getKeyframes());
      check(
        frames.some((f) => f.scale) && !frames.some((f) => f.filter),
        "precedence / scale",
      );
      check(
        (await done) && calls.join() === "AB,AC,prepare,enter,text,*,teardown",
        "lifecycle " + calls,
      );
      check(!document.querySelector("style[data-torph]"), "style leak");
      draw("A");
      const cancelled = shared.transition(
        root,
        () => {
          draw("B", true);
        },
        {
          plugins: [
            {
              name: "slow",
              animate: { text: { enter: () => new Promise(() => {}) } },
            },
          ],
        },
      );
      shared.destroy();
      check(!(await cancelled) && !layer(), "pending plugin");
      const bad = createSharedText({
        plugins: [
          {
            name: "broken",
            animate: {
              text: {
                enter() {
                  throw Error("broken hook");
                },
              },
            },
          },
        ],
      });
      draw("S");
      let failed = false;
      try {
        await bad.transition(root, () => {
          draw("ST", true);
        });
      } catch (e) {
        failed = e.message === "broken hook";
      }
      check(
        failed && !layer() && !document.querySelector("style[data-torph]"),
        "failed hook cleanup",
      );
      bad.destroy();
      if (make.flock && make.weave) {
        for (const motion of [make.weave(), make.flock({ seed: 17 })]) {
          const shared = createSharedText({
            plugins: [make.blur(), motion, core.scale()],
            ease: "linear",
            duration: 800,
          });
          const first = draw("AB");
          const second = first.cloneNode();
          second.textContent = "CD";
          root.append(second);
          const rect = (el) => {
            const r = document.createRange(),
              n = document
                .createTreeWalker(el, NodeFilter.SHOW_TEXT)
                .nextNode();
            r.setStart(n, 0);
            r.setEnd(n, 1);
            return r.getBoundingClientRect();
          };
          const start = rect(second);
          let target;
          const done = shared.transition(root, () => {
            target = draw("CDBAZ", true);
            target.style.fontSize = "47px";
          });
          const end = rect(target);
          const box = layer().querySelector("[torph-item]");
          const all = document.getAnimations();
          const seek = (t) => {
            for (const a of all) {
              a.pause();
              a.currentTime = t;
            }
            return rect(box);
          };
          const a = seek(0),
            b = seek(800);
          const near = (a, b) =>
            Math.max(
              Math.abs(a.x - b.x),
              Math.abs(a.y - b.y),
              Math.abs(a.height - b.height),
            ) < 1.1;
          check(
            near(a, start) && near(b, end),
            motion.name + " endpoints " + JSON.stringify({ a, b, start, end }),
          );
          seek(300);
          const z = [...layer().children].find((b) => b.textContent === "Z");
          check(
            z
              .getAnimations()
              .some((a) => a.effect.getKeyframes().some((k) => k.filter)),
            "missing blur",
          );
          const reverse = shared.transition(root, () => {
            draw("ABCD");
          });
          check(!(await done) && layer(), "interruption");
          shared.destroy();
          check(!(await reverse) && !layer(), "cancel reverse");
        }
      }
    }, names);
    assert.deepEqual(errors, []);
    console.log(
      engine.name(),
      names.length,
      "plugin entries passed, composition and cleanup passed",
    );
  } finally {
    await browser.close();
  }
}
