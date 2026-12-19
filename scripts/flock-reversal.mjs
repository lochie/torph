import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import { chromium, webkit } from "playwright";

const dist = new URL("../packages/torph/dist/", import.meta.url);
const modules = new Map([
  ["/core", await readFile(new URL("index.mjs", dist), "utf8")],
  ["/flock", await readFile(new URL("plugins/flock/index.mjs", dist), "utf8")],
]);
for (const name of await readdir(dist)) {
  if (name.startsWith("chunk-") && name.endsWith(".mjs"))
    modules.set("/" + name, await readFile(new URL(name, dist), "utf8"));
}

for (const engine of [webkit, chromium]) {
  const browser = await engine.launch({
    executablePath: process.env[engine.name().toUpperCase() + "_PATH"],
  });
  try {
    const page = await browser.newPage();
    await page.route("http://torph.test/**", (route) => {
      const file = new URL(route.request().url()).pathname;
      if (file === "/")
        return route.fulfill({
          contentType: "text/html",
          body: `<!doctype html><script type="importmap">{"imports":{"torph":"/core"}}</script>
          <style>body{font:48px/1.2 Arial}</style><span id="label"></span>`,
        });
      const body = modules.get(file);
      return body
        ? route.fulfill({ contentType: "text/javascript", body })
        : route.abort();
    });
    await page.goto("http://torph.test/");
    const jump = await page.evaluate(async () => {
      const { TextMorph } = await import("/core");
      const { flock } = await import("/flock");
      const element = document.querySelector("#label");
      const morph = new TextMorph({
        element,
        plugins: [flock({ seed: 42 })],
        duration: 800,
        respectReducedMotion: false,
      });
      const a = "SCHOOL MASTER",
        b = "THE CLASSROOM";
      const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
      let worst = 0;
      morph.update(a);
      for (const delay of [180, 260, 310, 385]) {
        morph.update(b);
        await wait(delay);
        for (const target of [a, b]) {
          const boxes = [...element.querySelectorAll("[torph-id]")].filter(
            (box) => box.textContent.trim(),
          );
          if (
            boxes.length !== 12 ||
            !boxes.some((box) => box.getAnimations().length)
          )
            throw Error("Expected a live flight");
          const before = boxes.map((box) => box.getBoundingClientRect());
          if (
            target === a &&
            !before.some((r) => Math.abs(r.y - before[0].y) > 2)
          )
            throw Error("Letters did not leave the line");
          // Allow other work in this update without pausing or seeking the flight.
          const until = performance.now() + 8;
          while (performance.now() < until) {}
          morph.update(target);
          boxes.forEach((box, i) => {
            if (!element.contains(box))
              throw Error("Lost a letter on reversal");
            const after = box.getBoundingClientRect();
            worst = Math.max(
              worst,
              Math.hypot(after.x - before[i].x, after.y - before[i].y),
            );
          });
          await wait(100);
        }
        await Promise.all(
          element.getAnimations({ subtree: true }).map((a) => a.finished),
        );
        morph.update(a);
        await Promise.all(
          element.getAnimations({ subtree: true }).map((a) => a.finished),
        );
      }
      morph.destroy();
      return worst;
    });
    assert.ok(jump < 2, `${engine.name()} jumped ${jump}px`);
    console.log(engine.name(), "max reversal displacement", jump, "px");
  } finally {
    await browser.close();
  }
}
