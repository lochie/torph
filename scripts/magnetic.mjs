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
        <style>main{font:64px/1 monospace;padding:100px;margin:20px}</style><main></main>`,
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
      const { magnetic } = await import("/plugins/magnetic/index.mjs");
      const element = document.querySelector("main");
      window.mount = (mode) => {
        window.morph?.destroy();
        window.morph = new TextMorph({
          element,
          plugins: [magnetic({ mode, radius: 100, strength: 20 })],
        });
        morph.update("Torph");
      };
    });
    const root = page.locator("main");
    const box = root.locator("[torph-item]").first();
    const pose = () =>
      box.evaluate((el) => {
        return parseFloat(getComputedStyle(el).translate) || 0;
      });
    for (const mode of ["attract", "repel"]) {
      await page.evaluate((mode) => mount(mode), mode);
      assert.equal(await root.locator("[torph-item]").count(), 5);
      const rect = await box.boundingBox();
      const x = rect.x + rect.width / 2,
        y = rect.y + rect.height / 2;
      const sign = mode === "attract" ? 1 : -1;
      await page.mouse.move(x - sign * 45, y);
      await page.waitForTimeout(100);
      const timing = await box.evaluate((el) =>
        el.getAnimations().map((a) => a.effect.getTiming()),
      );
      assert(
        timing.some(
          (t) =>
            t.duration === 400 &&
            t.easing.replaceAll(" ", "") === "cubic-bezier(0.19,1,0.22,1)",
        ),
        JSON.stringify(timing),
      );
      await page.waitForTimeout(360);
      const moved = await pose();
      assert(moved < -16 && moved >= -20, mode + " " + moved);
      await page.mouse.move(1, 1);
      await page.waitForTimeout(480);
      assert.equal(await pose(), 0);
      await page.mouse.move(x + 45, y);
      await page.waitForTimeout(180);
      const before = await pose();
      assert(before * sign > 4);
      const start = await page.evaluate(() => {
        morph.update("Torch");
        return document.querySelector("[torph-item]").getBoundingClientRect()
          .left;
      });
      assert(
        Math.abs(start - rect.x - before) < 3,
        JSON.stringify({ start, rect, before }),
      );
      await page.waitForSelector("[torph-magnetic]");
      assert.equal(await root.locator("[torph-sr]").textContent(), "Torch");
      assert.equal(await pose(), 0);
      await page.mouse.move(x - 40, y);
      await page.waitForTimeout(120);
      assert((await pose()) * sign < -5);
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.waitForSelector("[torph-magnetic]", { state: "detached" });
      assert.equal(await pose(), 0);
      await page.emulateMedia({ reducedMotion: "no-preference" });
      await page.waitForSelector("[torph-magnetic]");
      await page.evaluate(() => {
        morph.configure({ disabled: true });
        morph.update("Off");
      });
      assert.equal(await root.textContent(), "Off");
      await page.evaluate(() => {
        morph.configure({ disabled: false });
        morph.update("Off");
      });
      assert.equal(
        await root.locator("[torph-item]").count(),
        3,
        "same text should reactivate",
      );
      await page.evaluate(() => {
        morph.update("On");
        morph.destroy();
      });
      assert.equal(await root.textContent(), "On");
      assert.equal(await root.locator("[aria-hidden]").count(), 0);
      assert.equal(await root.locator("[style*='magnetic']").count(), 0);
      assert.equal(await root.getAttribute("torph-magnetic"), null);
    }
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.evaluate(() => mount("repel"));
    assert.equal(await root.textContent(), "Torph");
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.waitForSelector("[torph-magnetic]", { timeout: 2000 });
    await page.evaluate(() => morph.destroy());
    assert.equal(await root.textContent(), "Torph");
    assert.equal(await root.locator("[aria-hidden]").count(), 0);

    for (const angle of [0, 90]) {
      await page.evaluate((angle) => {
        const aside = document.createElement("aside");
        aside.id = "independent";
        document.body.append(aside);
        const host = document.createElement("section");
        document.body.append(host);
        host.append(document.querySelector("main"));
        host.style.cssText =
          "position:absolute; left:310px; top:190px; width:440px; transform:rotate(" +
          angle +
          "deg) scale(1.5)";
        mount("attract");
      }, angle);
      const start = await box.boundingBox();
      await page.mouse.move(
        start.x + start.width / 2 - 45,
        start.y + start.height / 2,
      );
      await page.waitForTimeout(460);
      const end = await box.boundingBox();
      assert(
        start.x - end.x > 14 &&
          start.x - end.x < 20.1 &&
          Math.abs(start.y - end.y) < 1,
        JSON.stringify({ angle, start, end }),
      );
      await page.evaluate(() =>
        document.querySelector("aside").dispatchEvent(new Event("scroll")),
      );
      await page.waitForTimeout(160);
      assert(Math.abs((await box.boundingBox()).x - end.x) < 1);
      await page.evaluate(() =>
        document
          .querySelector("main")
          .parentElement.dispatchEvent(new Event("scroll")),
      );
      await page.waitForTimeout(460);
      assert(Math.abs((await box.boundingBox()).x - start.x) < 1);
      if (!angle) {
        const next = root.locator("[torph-item]").nth(1);
        const gap = (await next.boundingBox()).x - start.x;
        await page.mouse.move(
          start.x + start.width,
          start.y + start.height / 2,
        );
        await page.waitForTimeout(450);
        const remaining =
          (await next.boundingBox()).x - (await box.boundingBox()).x;
        assert(remaining >= 0.82 * gap - 0.1 && remaining < gap);
      }
      await page.evaluate(() => morph.destroy());
    }
    assert.deepEqual(errors, []);
    console.log(
      engine.name(),
      "attract, repel, release, morph handoff, reduced motion and cleanup passed",
    );
  } finally {
    await browser.close();
  }
}
