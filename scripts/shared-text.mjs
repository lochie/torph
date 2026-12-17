import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { chromium, webkit, firefox } from "playwright";

const dist = new URL("../packages/torph/dist/", import.meta.url);
const modules = new Map([
  ["/core", await readFile(new URL("index.mjs", dist), "utf8")],
  ["/shared", await readFile(new URL("shared/index.mjs", dist), "utf8")],
]);
const engines = [chromium, webkit];
if (process.argv.includes("--firefox")) engines.push(firefox);
for (const engine of engines) {
  const browser = await engine.launch({
    executablePath: process.env[engine.name().toUpperCase() + "_PATH"],
    timeout: 15000,
  });
  try {
    const page = await browser.newPage();
    await page.route("http://torph.test/**", (route) => {
      const file = new URL(route.request().url()).pathname;
      if (file === "/")
        return route.fulfill({
          contentType: "text/html",
          body: `<!doctype html><script type="importmap">{"imports":{"torph":"/core"}}</script>
        <style>body{font:24px/1.2 Arial} h1{margin:120px;font-size:58px;font-weight:normal;transform:scale(.9)}</style>
        <span>BUILD</span> <span>BETTER</span>`,
        });
      const body = modules.get(file);
      return body
        ? route.fulfill({ contentType: "text/javascript", body })
        : route.abort();
    });
    await page.goto("http://torph.test/");
    for (const reduced of [false, true]) {
      await page.emulateMedia({
        reducedMotion: reduced ? "reduce" : "no-preference",
      });
      await page.reload();
      const result = await page.evaluate(async () => {
        const { createSharedText } = await import("/shared");
        const shared = createSharedText({ duration: 800 });
        const source = [...document.querySelectorAll("span")];
        const at = (label) => {
          const range = document.createRange();
          range.setStart(label.firstChild, 0);
          range.setEnd(label.firstChild, 1);
          return range.getBoundingClientRect();
        };
        const before = at(source[0]);
        shared.capture("title", source);
        const title = document.createElement("h1");
        title.textContent = "BUILD BETTER PRODUCTS";
        document.body.replaceChildren(title);
        const after = at(title);
        const done = shared.play("title", title);
        const layer = document.querySelector("[torph-shared]");
        if (layer) {
          if (
            !layer.inert ||
            layer.getAttribute("aria-hidden") !== "true" ||
            layer.children.length !== 19
          )
            throw Error("Unexpected flight layer");
          const all = document.getAnimations();
          const seek = (t) => {
            for (const a of all) {
              a.pause();
              a.currentTime = t;
            }
            return at(layer.firstChild);
          };
          const start = seek(0),
            mid = seek(100),
            end = seek(800);
          if (
            Math.abs(start.y - before.y) > 1 ||
            Math.abs(end.y - after.y) > 1 ||
            mid.y <= start.y ||
            mid.y >= end.y
          )
            throw Error("Unexpected letter position");
          all.forEach((a) => a.finish());
        }
        const played = await done;
        shared.destroy();
        return [
          played,
          document.querySelectorAll("[torph-shared]").length,
          title.textContent,
          getComputedStyle(title).opacity,
        ];
      });
      assert.deepEqual(result, [!reduced, 0, "BUILD BETTER PRODUCTS", "1"]);
    }
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.reload();
    const checks = await page.evaluate(async () => {
      const { createSharedText } = await import("/shared");
      const shared = createSharedText({ duration: 900, ease: "linear" });
      const root = document.createElement("main");
      document.body.replaceChildren(root);
      const layers = () => [...document.querySelectorAll("[torph-shared]")];
      function seek(time) {
        for (const animation of document.getAnimations()) {
          animation.pause();
          animation.currentTime = time;
        }
      }
      function finish() {
        for (const animation of document.getAnimations()) animation.finish();
      }
      function position(el) {
        const range = document.createRange();
        range.selectNodeContents(el);
        return range.getBoundingClientRect();
      }
      function check(value, message) {
        if (!value) throw Error(message);
      }
      const list =
        '<span data-shared-id="a">A</span><span data-shared-id="a">B</span><span data-shared-id="b">A</span>';
      const detail =
        '<h1 data-shared-id="a">BA</h1><p data-shared-id="b">A</p>';
      root.innerHTML = list;
      const forward = shared.transition(root, () => {
        history.pushState({}, "", "/detail");
        root.innerHTML = detail;
      });
      check(layers().length === 2, "independent flights");
      seek(360);
      const mid = position(layers()[0].children[1]);
      for (const animation of document.getAnimations()) animation.play();
      const back = shared.transition(root, async () => {
        await new Promise((resolve) => {
          window.addEventListener("popstate", () => resolve(), { once: true });
          history.back();
        });
        root.innerHTML = list;
      });
      check(
        layers().length === 2 &&
          document.getAnimations().every((a) => a.playState === "paused"),
        "missing frame during navigation",
      );
      await new Promise((resolve) =>
        window.addEventListener("popstate", resolve, { once: true }),
      );
      await new Promise((resolve) => requestAnimationFrame(resolve));
      check(location.pathname === "/" && layers().length === 2, "history back");
      seek(0);
      const start = position(layers()[0].firstChild);
      check(Math.hypot(start.x - mid.x, start.y - mid.y) < 1, "reverse jumped");
      check(!(await forward), "old transition completed");
      finish();
      check((await back) && !layers().length, "reverse cleanup");

      root.innerHTML = '<span data-shared-id="face">R</span>';
      const changed = shared.transition(root, () => {
        root.innerHTML =
          '<h1 data-shared-id="face" style="font-family:Georgia;opacity:.7">R</h1>';
      });
      const [oldFace, newFace] = layers()[0].children;
      check(
        oldFace.style.fontFamily !== newFace.style.fontFamily,
        "typeface unchanged",
      );
      seek(450);
      check(
        Math.abs(Number(getComputedStyle(oldFace).opacity) - 0.5) < 0.02 &&
          Math.abs(Number(getComputedStyle(newFace).opacity) - 0.35) < 0.02,
        "face crossover",
      );
      finish();
      check(
        (await changed) && getComputedStyle(root.firstChild).opacity === "0.7",
        "opacity restoration",
      );

      root.innerHTML = '<span data-shared-id="face">AA</span>';
      const outward = shared.transition(root, () => {
        root.innerHTML =
          '<h1 data-shared-id="face" style="font-family:Georgia">AA</h1>';
      });
      seek(410);
      const positions = [0, 2].map((i) => position(layers()[0].children[i]).x);
      const returning = shared.transition(root, async () => {
        root.replaceChildren();
        await new Promise((resolve) => requestAnimationFrame(resolve));
        check(layers().length === 1, "frame lost during unmount");
        root.innerHTML = '<span data-shared-id="face">AA</span>';
      });
      await new Promise((resolve) => requestAnimationFrame(resolve));
      check(!(await outward), "outdated flight completed");
      seek(0);
      const restored = [...layers()[0].children];
      check(
        restored.length === 4 &&
          restored.every(
            (el, i) =>
              Math.abs(position(el).x - positions[Math.floor(i / 2)]) < 1,
          ),
        "duplicate glyph on reversal",
      );
      finish();
      check(await returning, "reverse typeface change");

      root.innerHTML =
        '<div><span data-shared-id="panel">A</span></div><div hidden><h1 data-shared-id="panel">A</h1></div>';
      const switched = shared.transition(root, () => {
        root.firstChild.hidden = true;
        root.lastChild.hidden = false;
      });
      check(layers().length === 1, "hidden panel blocked transition");
      finish();
      check(await switched, "panel completion");

      root.innerHTML =
        '<span data-shared-id="name">A</span><aside style="opacity:0"><b data-shared-id="name">A</b></aside>';
      const outwardVisible = shared.transition(root, () => {
        root.firstChild.style.marginLeft = "100px";
      });
      check(
        layers().length === 1 && layers()[0].textContent === "A",
        "transparent duplicate",
      );
      seek(350);
      const visibleMid = position(layers()[0].firstChild);
      const returnVisible = shared.transition(root, () => {
        root.firstChild.style.marginLeft = "0";
      });
      seek(0);
      check(
        layers().length === 1 &&
          Math.abs(visibleMid.x - position(layers()[0].firstChild).x) < 1,
        "lost own hidden target",
      );
      finish();
      check(
        !(await outwardVisible) && (await returnVisible),
        "transparent reversal cleanup",
      );
      const swap = () => {
        root.firstChild.style.opacity =
          root.firstChild.style.opacity === "0" ? "1" : "0";
        root.lastChild.style.opacity =
          root.firstChild.style.opacity === "0" ? "1" : "0";
      };
      const toPanel = shared.transition(root, swap);
      seek(350);
      const fromPanel = shared.transition(root, swap);
      check(layers().length === 1, "transparent panel swap lost");
      finish();
      check(
        !(await toPanel) && (await fromPanel),
        "transparent panel swap cleanup",
      );
      for (const event of ["scroll", "resize", "remove", "text", "cancel"]) {
        root.innerHTML = list;
        const done = shared.transition(root, () => {
          root.innerHTML = detail;
        });
        check(layers().length === 2, "missing active groups");
        if (event === "remove") root.remove();
        else if (event === "text") root.textContent = "changed";
        else if (event === "cancel") shared.destroy();
        else window.dispatchEvent(new Event(event));
        check(
          !(await done) && !layers().length && !document.getAnimations().length,
          event,
        );
        if (!root.isConnected) document.body.append(root);
      }
      for (const unit of ["word", "label"]) {
        const group = createSharedText({ unit });
        root.innerHTML = '<span data-shared-id="name">New York</span>';
        const done = group.transition(root, () => {
          root.firstChild.style.marginLeft = "40px";
        });
        check(
          layers()[0]?.childElementCount === (unit === "word" ? 2 : 1),
          unit,
        );
        finish();
        check(await done, "group completion");
        group.destroy();
      }
      root.innerHTML =
        '<div data-shared-id="rotated" style="transform:rotate(15deg)">text</div>';
      check(
        !(await shared.transition(root, () => {
          root.firstChild.style.transform = "none";
        })),
        "rotated text",
      );
      root.innerHTML = '<div data-shared-id="joined">مرحبا</div>';
      const joined = shared.transition(root, () => {
        root.firstChild.style.marginLeft = "60px";
      });
      check(layers()[0]?.childElementCount === 1, "joined script");
      finish();
      check(await joined, "joined completion");
      shared.destroy();
      return layers().length;
    });
    assert.equal(checks, 0);
    await page.reload();
    await page.evaluate(async () => {
      const { createSharedText } = await import("/shared");
      const shared = createSharedText({ duration: 5000 });
      document.body.innerHTML = '<span data-shared-id="title">Title</span>';
      window.finished = shared.transition(document, async () => {
        await new Promise((resolve) => requestAnimationFrame(resolve));
        document.body.innerHTML = '<h1 data-shared-id="title">Title</h1>';
      });
    });
    await page.waitForSelector("[torph-shared]", { state: "attached" });
    const tree = await page.locator("body").ariaSnapshot();
    assert.match(tree, /heading "Title"/);
    assert.equal(tree.match(/Title/g)?.length, 1);
    await page.emulateMedia({ reducedMotion: "reduce" });
    assert.equal(await page.evaluate(() => window.finished), false);
    assert.equal(await page.locator("[torph-shared]").count(), 0);
    console.log(engine.name(), "shared text passed");
  } finally {
    await browser.close();
  }
}
