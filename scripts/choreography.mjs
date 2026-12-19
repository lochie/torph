import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import { chromium, webkit } from "playwright";

const dist = new URL("../packages/torph/dist/", import.meta.url);
const names = await readdir(new URL("plugins/", dist));
const shared = (await readdir(dist)).includes("shared");
const paths = [
  "squash",
  ...["flock", "weave"].filter((n) => names.includes(n)),
];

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
      async ({ shared, paths }) => {
        const { TextMorph, scale } = await import("torph");
        const load = async (name) =>
          (await import("/plugins/" + name + "/index.mjs"))[name];
        const choreography = await load("choreography"),
          wave = await load("wave"),
          dissolve = await load("dissolve");
        const scope = shared
          ? (await import("/shared/index.mjs")).createSharedText()
          : null;
        const root = document.querySelector("main");
        const element = document.querySelector("#text");
        const draw = (text, detail = false) => {
          const el = document.createElement(detail ? "section" : "span");
          el.dataset.sharedId = "test";
          el.textContent = text;
          root.replaceChildren(el);
        };
        function check(ok, why) {
          if (!ok) throw Error(why);
        }
        function verify(host, path) {
          const items = [...host.querySelectorAll("[torph-item]")];
          const frames = (el) =>
            el.getAnimations().flatMap((a) => a.effect.getKeyframes());
          const entry = items.find((el) => el.textContent === "!");
          const exit = items.find((el) => el.textContent === "R");
          check(
            entry && frames(entry).some((k) => k.transform?.includes("rotate")),
            "missing wave",
          );
          check(
            exit && frames(exit).some((k) => k.maskSize || k.maskImage),
            "missing dissolve",
          );
          check(
            [entry, exit].every((el) => frames(el).some((k) => k.scale)),
            "missing scale",
          );
          const survivors = items.filter((el) => el !== entry && el !== exit);
          check(
            survivors.some((el) =>
              el
                .getAnimations()
                .some(
                  (a) =>
                    a.effect.getKeyframes().length >=
                    (path === "squash" ? 6 : 15),
                ),
            ),
            "missing " + path + " route",
          );
        }
        for (const path of paths) {
          const make = await load(path);
          const plugins = [
            choreography({
              enter: wave(),
              persist: make(path === "flock" ? { seed: 17 } : undefined),
              exit: dissolve(),
              decorate: scale(),
            }),
          ];
          const options = { plugins, duration: 650 };
          const text = new TextMorph({ element, ...options });
          text.update("DREAM");
          text.update("MADE!");
          verify(element, path);
          if (scope) {
            draw("DREAM");
            const forward = scope.transition(
              root,
              () => draw("MADE!", true),
              options,
            );
            verify(document.querySelector("[torph-shared]"), path);
            for (const a of document.getAnimations()) {
              a.pause();
              a.currentTime = 170;
            }
            const reverse = scope.transition(root, () => draw("DREAM"), {
              plugins,
              duration: 120,
            });
            check(!(await forward), "superseded flight");
            check(await reverse, "reverse failed");
            check(
              !document.querySelector("[torph-shared]") &&
                getComputedStyle(root.firstChild).opacity === "1",
              "layer cleanup",
            );
          }
          text.update("DREAM");
          text.destroy();
          element.replaceChildren();
        }
        const shimmer = {
          name: "shimmer",
          decorate: {
            text: {
              enter(box, ctx) {
                return [
                  ctx.animate(box, [{ opacity: 1 }, { opacity: 0.7 }], {
                    iterations: Infinity,
                    duration: 50,
                  }),
                ];
              },
            },
          },
        };
        const plugins = [choreography({ enter: wave(), decorate: shimmer })];
        const deadline = new Promise((resolve) =>
          setTimeout(() => resolve(false), 1800),
        );
        let finish;
        const complete = new Promise((resolve) => {
          finish = resolve;
        });
        const text = new TextMorph({
          element,
          duration: 90,
          plugins,
          onAnimationComplete: () => finish(true),
        });
        text.update("A");
        text.update("AB");
        check(
          await Promise.race([complete, deadline]),
          "ambient decorator blocked TextMorph",
        );
        check(
          element.querySelector("[torph-text]")?.textContent === "AB",
          "ambient decorator blocked resting text",
        );
        text.destroy();
        if (scope) {
          draw("A");
          const done = scope.transition(root, () => draw("AB", true), {
            duration: 90,
            plugins,
          });
          check(
            await Promise.race([done, deadline]),
            "ambient decorator blocked Shared Text",
          );
          check(
            !document.querySelector("[torph-shared]"),
            "shimmer overlay leaked",
          );
        }
        scope?.destroy();
      },
      { paths, shared },
    );
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.evaluate(async () => {
      const { TextMorph } = await import("torph");
      const { choreography } = await import("/plugins/choreography/index.mjs");
      const element = document.querySelector("#text");
      const text = new TextMorph({
        element,
        plugins: [
          choreography({
            enter: {
              name: "fail",
              read() {
                throw Error("unexpected read");
              },
            },
          }),
        ],
      });
      text.update("A");
      text.update("B");
      if (
        !element.textContent.includes("B") ||
        element.getAnimations({ subtree: true }).length
      )
        throw Error("reduced motion");
      text.destroy();
    });
    assert.deepEqual(errors, []);
    console.log(
      engine.name(),
      paths.join(", "),
      shared ? "TextMorph and Shared Text" : "TextMorph",
      "passed",
    );
  } finally {
    await browser.close();
  }
}
