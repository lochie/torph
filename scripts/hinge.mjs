import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import { chromium, webkit } from "playwright";

const dist = new URL("../packages/torph/dist/", import.meta.url);
const names = await readdir(new URL("plugins/", dist));
const shared = (await readdir(dist)).includes("shared");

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
 <script type="importmap">{"imports":{"torph":"/index.mjs"}}</script>
 <style>body{font:36px/1.2 Arial}main{margin-top:160px}section{margin:110px 230px}</style>
 <span id="text"></span><main></main>`,
        });
      if (!name.endsWith(".mjs")) return route.abort();
      return route.fulfill({
        contentType: "text/javascript",
        body: await readFile(new URL(name, dist)),
      });
    });
    await page.goto("http://torph.test/");
    await page.evaluate(
      async ({ shared, combined }) => {
        const { TextMorph, scale, MorphController } = await import("torph");
        const load = async (name) =>
          (await import("/plugins/" + name + "/index.mjs"))[name];
        const make = await load("hinge");
        const element = document.querySelector("#text");

        element.style.font = "bold 60px/1.2 monospace";
        function check(ok, msg) {
          if (!ok) throw Error(msg);
        }
        const groups = () => [
          ...document.querySelectorAll("[data-torph-turn]"),
        ];
        function seek(ms) {
          for (const a of document.getAnimations()) {
            a.pause();
            a.currentTime = ms;
          }
        }
        async function finish() {
          for (const a of document.getAnimations()) a.finish();
          await new Promise(requestAnimationFrame);
          await new Promise(requestAnimationFrame);
        }
        const items = () =>
          element.querySelectorAll("[torph-item]:not([torph-exiting])");
        for (const variant of ["smooth", "mechanical"]) {
          const view = new TextMorph({
            element,
            plugins: [make({ variant })],
            ease: "linear",
            duration: 1000,
          });
          view.update("AB");
          view.update("");
          await finish();
          view.update("DE");
          check(
            groups().length === 2 &&
              items()[0].getAttribute("torph-id") !== "empty",
            "first cell after empty",
          );
          await finish();
          view.update("FE");
          check(
            groups().length === 1 &&
              items()[0].querySelector("[data-torph-turn]"),
            "first position lost",
          );
          await finish();
          view.update("FE ");
          check(!groups().length, "blank entry");
          await finish();
          view.update("FE");
          check(!groups().length, "blank exit");
          await finish();
          view.destroy();
          element.replaceChildren();

          element.style.font = "60px/1.2 Arial";
          const resize = new TextMorph({
            element,
            plugins: [make({ variant })],
            duration: 1000,
            ease: "linear",
          });
          resize.update("iA");
          resize.update("WB");
          seek(250);
          const x = items()[1].getBoundingClientRect().left;
          const width = items()[0].getBoundingClientRect().width;
          resize.update("iC");
          seek(0);
          check(
            Math.abs(items()[1].getBoundingClientRect().left - x) < 1,
            "interrupted slide jumped",
          );
          resize.destroy();
          check(
            !element.getAnimations({ subtree: true }).length,
            "slide after destroy",
          );
          element.replaceChildren();
          const shrink = new TextMorph({
            element,
            plugins: [make({ variant })],
            duration: 1000,
            ease: "linear",
          });
          shrink.update("W");
          shrink.update("i");
          seek(0);
          const old = groups()[0].children[1];
          check(
            Math.abs(old.getBoundingClientRect().width - width) < 1,
            "wide outgoing face clipped",
          );
          await finish();
          check(
            !groups().length &&
              items()[0].getBoundingClientRect().width < width,
            "narrow landing",
          );
          shrink.destroy();
          element.replaceChildren();
          element.style.font = "bold 60px/1.2 monospace";
        }
        const clicks = [];
        const controller = new MorphController();
        controller.attach(element, {
          plugins: [make({ onClick: () => clicks.push("old") })],
        });
        controller.update("A");
        await finish();
        controller.configure({
          plugins: [make({ onClick: () => clicks.push("new") })],
        });
        controller.update("B");
        await finish();
        await finish();
        check(clicks.join() === "new", "stale callback " + clicks);
        controller.destroy();
        element.replaceChildren();
        element.dataset.hinge = "airport";
        for (const ease of [undefined, "linear"]) {
          const plain = new TextMorph({
            element,
            plugins: [make()],
            ...(ease ? { ease } : {}),
          });
          plain.update("AB");
          check(
            getComputedStyle(items()[0], "::after").content === "none",
            "theme seam on smooth",
          );
          plain.update("CD");
          const [first, second] = groups();
          check(
            first.dataset.torphTurn === "smooth" &&
              !first.querySelector("[data-torph-shade]"),
            "smooth styling",
          );
          check(getComputedStyle(first, "::after").content === "none", "seam");
          check(
            second.getAnimations()[0].effect.getTiming().delay === 0,
            "smooth stagger",
          );
          seek(100);
          const height = first.children[3].getBoundingClientRect().height;
          check(ease ? height < 1 : height > 10, "host easing " + height);
          plain.update("EF");
          check(
            groups()[0].children[1].dataset.glyph === (ease ? "A" : "C"),
            "eased interruption",
          );
          plain.destroy();
          element.replaceChildren();
        }
        element.dataset.hingeSeam = "";
        let ticks = 0;
        const board = new TextMorph({
          element,
          duration: 1000,
          plugins: [
            make({ variant: "mechanical", stagger: 0, onClick: () => ticks++ }),
          ],
        });
        board.update("09:59");
        check(
          getComputedStyle(items()[0], "::after").content !== "none",
          "missing board seam",
        );
        board.update("10:00");
        check(groups().length === 4, "turn count " + groups().length);
        check(
          element.querySelector("[torph-sr]").textContent === "10:00",
          "logical value",
        );
        const [group] = groups();
        check(
          group.getAttribute("aria-hidden") === "true" && !group.textContent,
          "hidden graphics",
        );
        check(
          group.dataset.torphTurn === "mechanical" &&
            group.querySelector("[data-torph-shade]"),
          "mechanical styling",
        );
        const panels = [...group.querySelectorAll("[data-torph-half]")];
        check(panels.map((p) => p.dataset.glyph).join("") === "1001", "faces");
        for (const ms of [0, 490, 500, 510, 990]) {
          seek(ms);
          const heights = panels.map((el) => el.getBoundingClientRect().height);
          check(
            heights[0] > 25 && Math.abs(heights[0] - heights[1]) < 1,
            "fixed halves " + heights,
          );
          check(heights[ms < 500 ? 3 : 2] < 1, "edge " + ms + " " + heights);
          if (ms === 500) check(heights[3] < 1, "handoff");
        }
        seek(210);
        board.update("22:22");
        check(
          groups()[0]?.children[1].dataset.glyph === "0",
          "interrupted start " + groups()[0]?.outerHTML,
        );
        seek(730);
        board.update("33:33");
        check(
          groups()[0]?.children[1].dataset.glyph === "2",
          "interrupted end",
        );
        await Promise.all(
          document.getAnimations().map((a) => {
            a.finish();
            return a.finished;
          }),
        );
        check(
          !groups().length && ticks === 4,
          "cleanup " + groups().length + " " + ticks,
        );
        board.destroy();
        element.replaceChildren();
        const p = make({
          variant: "mechanical",
          flips: 3,
          glyphs: "XY",
          lighting: false,
          bounce: 0,
          stagger: 0.15,
        });
        const multi = new TextMorph({ element, plugins: [p], duration: 800 });
        multi.update("AB");
        multi.update("CD");
        check(
          groups().length === 6 && !element.querySelector("[data-torph-shade]"),
          "drum",
        );
        check(
          groups()[3].getAnimations()[0].effect.getTiming().delay === 120,
          "stagger",
        );
        for (const t of [0, 220, 430, 700]) {
          seek(t);
          check(
            groups().filter((g) => getComputedStyle(g).visibility === "visible")
              .length === 2,
            "visibility " + t,
          );
        }
        seek(505);
        const second = groups()[1].children[0].dataset.glyph;
        multi.update("EF");
        check(
          groups()[0].children[1].dataset.glyph === second,
          "mid-drum interruption",
        );
        multi.destroy();
        check(!groups().length, "destroy");
        for (const variant of ["smooth", "mechanical"]) {
          const plugins = combined
            ? [
                (await load("choreography"))({
                  enter: (await load("wave"))(),
                  persist: make({ variant }),
                  exit: (await load("dissolve"))(),
                  decorate: scale(),
                }),
              ]
            : [make({ variant })];
          element.replaceChildren();
          const demo = new TextMorph({ element, plugins, duration: 500 });
          demo.update("AB");
          demo.update("CDE");
          check(groups().length === (combined ? 2 : 3), "entry");
          for (const a of document.getAnimations()) a.finish();
          await new Promise(requestAnimationFrame);
          demo.update("F");
          check(
            groups().length === (combined ? 1 : 3),
            "exit " + groups().length,
          );
          demo.destroy();
          if (shared) {
            const scope = (
              await import("/shared/index.mjs")
            ).createSharedText();
            const root = document.querySelector("main");
            const draw = (s, detail = false) => {
              const el = document.createElement(detail ? "section" : "span");
              el.dataset.sharedId = "test";
              el.textContent = s;
              root.replaceChildren(el);
            };
            draw("ABCD");
            const flight = scope.transition(root, () => draw("CDYZ", true), {
              plugins,
              duration: 500,
            });
            check(groups().length === 4, "shared " + groups().length);
            seek(170);
            const reverse = scope.transition(root, () => draw("ABCD"), {
              plugins,
              duration: 150,
            });
            check(!(await flight) && (await reverse), "reverse");
            check(
              !document.querySelector("[torph-shared]") &&
                !groups().length &&
                getComputedStyle(root.firstChild).opacity === "1",
              "orphan layer",
            );
            scope.destroy();
          }
        }
      },
      { shared, combined: names.includes("choreography") },
    );
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.evaluate(async () => {
      const { TextMorph } = await import("torph");
      const { hinge } = await import("/plugins/hinge/index.mjs");
      const element = document.querySelector("main");
      element.replaceChildren();
      const view = new TextMorph({ element, plugins: [hinge()] });
      view.update("A");
      view.update("B");
      if (
        document.querySelector("[data-torph-turn]") ||
        !element.textContent.includes("B")
      )
        throw Error("reduced motion");
      view.destroy();
    });
    assert.deepEqual(errors, []);
    console.log(
      engine.name(),
      "hinge",
      shared ? "with Shared Text" : "",
      names.includes("choreography") ? "and Choreography" : "",
      "passed",
    );
  } finally {
    await browser.close();
  }
}
