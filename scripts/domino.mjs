import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { chromium, webkit } from "playwright";

const dist = new URL("../packages/torph/dist/", import.meta.url);
for (const engine of [chromium, webkit]) {
  const browser = await engine.launch({
    executablePath: process.env[engine.name().toUpperCase() + "_PATH"],
  });
  try {
    const page = await browser.newPage({ hasTouch: true });
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.route("**/*", async (route) => {
      const file = new URL(route.request().url()).pathname.slice(1);
      if (!file)
        return route.fulfill({
          contentType: "text/html",
          body: `<!doctype html><script type="importmap">{"imports":{"torph":"/index.mjs"}}</script>
        <style>main{font:92px/1.2 Arial;padding:100px;margin:20px}</style><main></main>`,
        });
      if (!file.endsWith(".mjs")) return route.abort();
      return route.fulfill({
        contentType: "text/javascript",
        body: await readFile(new URL(file, dist)),
      });
    });
    await page.goto("http://torph.test/");
    await page.evaluate(async () => {
      const { TextMorph } = await import("torph");
      const { domino } = await import("/plugins/domino/index.mjs");
      const element = document.querySelector("main");
      const check = (test, why) => {
        if (!test) throw Error(why);
      };
      const measure = (text, direction = "auto", dir = "ltr") => {
        element.replaceChildren();
        element.dir = dir;
        const instance = new TextMorph({
          element,
          plugins: [domino({ direction })],
        });
        instance.update(text);
        instance.update("New");
        const old = [...element.querySelectorAll("[torph-exiting]")];
        const events = old.map((el) => {
          const anim = el
            .getAnimations()
            .find((a) =>
              a.effect.getKeyframes().at(-1).transform?.includes("rotate"),
            );
          check(anim, "missing fall " + el.outerHTML);
          const { duration, delay } = anim.effect.getTiming();
          return { delay, duration, el, anim };
        });
        return { instance, events };
      };
      for (const [text, dir, direction] of [
        ["Wii", "ltr", "left"],
        ["Wii", "rtl", "auto"],
        ["Wii", "rtl", "right"],
      ]) {
        const { instance, events } = measure(text, direction, dir);
        const first = events.find((e) => e.delay === 0);
        const xs = events.map((e) => e.el.getBoundingClientRect().left);
        const reverse = direction !== "right";
        check(
          first.el.getBoundingClientRect().left ===
            (reverse ? Math.max(...xs) : Math.min(...xs)),
          "direction",
        );
        instance.destroy();
      }
      const regressions = [];
      const verify = (ok, why) => {
        if (!ok) regressions.push(why);
      };
      const arrivals = () =>
        [
          ...element.querySelectorAll(
            "[torph-item]:not([torph-exiting]):not(br)",
          ),
        ].map((box) => {
          const anim = box
            .getAnimations()
            .find((a) =>
              a.effect
                .getKeyframes()
                .some((k) => k.transform?.includes("rotate")),
            );
          return { box, anim, delay: anim.effect.getTiming().delay };
        });
      const start = (from, to, options = {}) => {
        element.replaceChildren();
        element.removeAttribute("dir");
        const instance = new TextMorph({
          element,
          plugins: [domino()],
          ...options,
        });
        instance.update(from);
        instance.update(to);
        return instance;
      };
      const multi = start("ABC\nDEF", "GHI\nJKL");
      const rows = arrivals();
      verify(
        rows[0].delay === rows[3].delay &&
          rows[1].delay > rows[0].delay &&
          rows[4].delay > rows[3].delay,
        "interleaved lines",
      );
      multi.destroy();
      verify(
        rows.every(({ anim }) => anim.playState === "idle"),
        "live motion after destroy",
      );
      verify(
        element.textContent === "GHI\nJKL" &&
          !element.querySelector("[aria-hidden]"),
        "unreadable text after destroy",
      );
      for (const [from, to, rtl] of [
        ["abc", "אבג", true],
        ["אבג", "abc", false],
      ]) {
        const mixed = start(from, to);
        const first = arrivals()[0];
        verify(
          first.delay === Math.min(...arrivals().map((a) => a.delay)) &&
            first.anim.effect
              .getKeyframes()[0]
              .transform.includes(rtl ? "rotate(68deg)" : "rotate(-68deg)"),
          "old direction for " + to,
        );
        mixed.destroy();
      }
      const swap = start("Before", "Middle");
      swap.update("After");
      await new Promise((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(resolve)),
      );
      verify(
        [...element.querySelectorAll("[torph-item]")].some(
          (el) => Number(getComputedStyle(el).opacity) > 0.1,
        ),
        "invisible on rapid reversal",
      );
      swap.destroy();
      const tuned = start("Wii", "Fall", { ease: "linear", duration: 625 });
      const moving = element
        .getAnimations({ subtree: true })
        .filter((a) =>
          a.effect
            .getKeyframes()
            .some((frame) => frame.transform?.includes("rotate")),
        );
      verify(
        moving.every(
          (a) =>
            a.effect.getTiming().easing === "linear" &&
            a.effect.getKeyframes().every((k) => k.easing === "linear"),
        ),
        "custom easing ignored",
      );
      verify(
        moving.every((a) => a.effect.getComputedTiming().endTime <= 625.01),
        "animation too long",
      );
      tuned.destroy();
      check(!regressions.length, regressions.join(", "));
      const a = measure("Wii");
      const [first, second] = a.events;
      const at = second.delay;
      const defaultEase = "cubic-bezier(0.19,1,0.22,1)";
      check(
        first.anim.effect
          .getKeyframes()
          .some((k) => k.easing.replaceAll(" ", "") === defaultEase),
        "default tilt easing",
      );
      check(
        arrivals().every(
          ({ anim }) =>
            anim.effect.getTiming().easing.replaceAll(" ", "") ===
              defaultEase &&
            Math.abs(anim.effect.getComputedTiming().endTime - 400) < 0.01,
        ),
        "default rise and duration",
      );
      const old = first.el.getBoundingClientRect();
      const neighbor = second.el.getBoundingClientRect();
      first.anim.pause();
      first.anim.currentTime = at;
      const matrix = new DOMMatrix(getComputedStyle(first.el).transform);
      const reach = 0.7 * 92 * matrix.b + (old.width / 2) * matrix.a;
      check(
        Math.abs(
          reach -
            (neighbor.left + neighbor.width / 2 - old.left - old.width / 2),
        ) < 1.5,
        "contact " + reach,
      );
      a.instance.destroy();
      const b = measure("iWi");
      check(b.events[1].delay > at, "narrow letter must take longer");
      window.morph = b.instance;
      await new Promise((resolve) =>
        setTimeout(resolve, b.events[1].delay + 15),
      );
      morph.update("Reversed");
    });
    const text = page.locator("[torph-text]");
    await page.waitForFunction(
      () => document.querySelector("[torph-text]")?.textContent === "Reversed",
    );
    assert.equal(await page.locator("[torph-item]").count(), 0);
    assert.equal(await page.locator("[torph-sr]").textContent(), "Reversed");
    await page.evaluate(() => {
      for (const value of [
        "A",
        "",
        "漢字",
        "3 2 1",
        "👩‍💻 Go",
        "אבג",
        "One\nTwo",
      ])
        morph.update(value);
    });
    await page.waitForFunction(
      () =>
        document.querySelector("[torph-sr]")?.textContent === "One\nTwo" &&
        !document.querySelector("[torph-item]"),
    );
    assert.equal(await text.count(), 1);
    await page.evaluate(() => {
      window.reduced = new Promise((done) =>
        matchMedia("(prefers-reduced-motion: reduce)").addEventListener(
          "change",
          () => done(),
          { once: true },
        ),
      );
    });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.evaluate(() => window.reduced);
    await page.evaluate(() => morph.update("Static"));
    assert.equal(await page.textContent("main"), "Static");
    await page.evaluate(() => morph.destroy());
    assert.deepEqual(errors, []);
    console.log(
      engine.name(),
      "contact, direction, interruption, Unicode, cleanup and reduced motion passed",
    );
  } finally {
    await browser.close();
  }
}
