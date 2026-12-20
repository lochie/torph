import { checkSizes } from "./sizes.mjs";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { build } from "esbuild";
import { transformAsync } from "@babel/core";
import linker from "@angular/compiler-cli/linker/babel";
import { chromium, webkit } from "playwright";
import "@angular/compiler";
import { provideZonelessChangeDetection } from "@angular/core";
import {
  bootstrapApplication,
  provideClientHydration,
} from "@angular/platform-browser";
import {
  provideServerRendering,
  renderApplication,
} from "@angular/platform-server";
import { Demo } from "./dist/angular.js";

const server = await renderApplication(
  (context) =>
    bootstrapApplication(
      Demo,
      {
        providers: [
          provideZonelessChangeDetection(),
          provideClientHydration(),
          provideServerRendering(),
        ],
      },
      context,
    ),
  {
    document:
      "<!doctype html><html><head></head><body><demo-app></demo-app></body></html>",
    url: "http://torph.test/",
    allowedHosts: ["torph.test"],
  },
);
assert.match(server, /<h1[^>]*>1,245\.00<\/h1>/);
console.log("Angular server fallback ready");

const client = `
import { provideZonelessChangeDetection } from "@angular/core";
import { bootstrapApplication, provideClientHydration } from "@angular/platform-browser";
import { Demo } from "./dist/angular.js";
window.firstHeading = document.querySelector("h1");
bootstrapApplication(Demo, {
  providers: [provideZonelessChangeDetection(), provideClientHydration()],
}).then(app => {
  window.demo = app.components[0].instance;
  window.dispose = () => app.destroy();
});`;

const solid = await transformAsync(await readFile("dist/solid.jsx", "utf8"), {
  presets: ["babel-preset-solid"],
  configFile: false,
  babelrc: false,
});
const bundle = async (contents) =>
  (
    await build({
      stdin: { contents, resolveDir: process.cwd() },
      bundle: true,
      write: false,
      format: "esm",
      platform: "browser",
      plugins: [
        {
          name: "angular-linker",
          setup(builder) {
            builder.onLoad({ filter: /\.mjs$/ }, async ({ path }) => {
              const source = await readFile(path, "utf8");
              if (!source.includes("ɵɵngDeclare")) return;
              return {
                contents: (
                  await transformAsync(source, {
                    filename: path,
                    plugins: [linker],
                    configFile: false,
                    babelrc: false,
                  })
                ).code,
              };
            });
          },
        },
      ],
    })
  ).outputFiles[0].text;

await checkSizes();
const angular = await bundle(client);
const elements = await bundle('import "./elements.js";\n' + solid.code);
const markup = `<!doctype html><body><torph-text id="early" value="old">old</torph-text>
<div id="preact"></div><div id="lit"></div><button id="update">Next</button><div id="solid"></div></body>`;
for (const engine of [chromium, webkit]) {
  const browser = await engine.launch({
    executablePath: process.env[engine.name().toUpperCase() + "_PATH"],
  });
  try {
    async function open(html, code, reducedMotion = "no-preference") {
      const page = await browser.newPage({ reducedMotion });
      page.setDefaultTimeout(5000);
      page.on("pageerror", (e) => errors.push(e.message));
      page.on("console", (m) => {
        if (m.type() === "error") errors.push(m.text().slice(0, 400));
      });
      await page.route("http://torph.test/**", (route) =>
        route.fulfill(
          route.request().url().endsWith("app.js")
            ? { contentType: "text/javascript", body: code }
            : {
                contentType: "text/html",
                body: html.replace(
                  "</body>",
                  '<script type="module" src="/app.js"></script></body>',
                ),
              },
        ),
      );
      await page.goto("http://torph.test/");
      return page;
    }
    const errors = [];
    try {
      const page = await open(server, angular);
      await page.waitForFunction(
        () =>
          window.demo &&
          document.querySelector("h1 [torph-sr]")?.textContent === "1,245.00",
      );
      assert.ok(
        await page.evaluate(
          () => window.firstHeading === document.querySelector("h1"),
        ),
      );
      await page.click("button");
      await page.waitForFunction(() => window.demo.completes === 1);
      assert.equal(await page.textContent("h1 [torph-sr]"), "1,246.00");
      assert.equal(await page.evaluate(() => window.demo.starts), 1);
      await page.evaluate(() => {
        for (let i = 1; i <= 100; i++) window.demo.price.set(1200 + i);
      });
      await page.waitForFunction(() => window.demo.starts === 2);
      assert.equal(await page.textContent("h1 [torph-sr]"), "1,300.00");
      await page.evaluate(() => window.demo.price.set(1400));
      await page.waitForFunction(() => window.demo.cancels === 1);
      await page.evaluate(() => {
        window.demo.locale.set("de");
        window.demo.disabled.set(true);
        window.demo.price.set(1450);
      });
      await page.waitForFunction(
        () => document.querySelector("h1").textContent === "1.450,00",
      );
      assert.equal(await page.evaluate(() => window.demo.starts), 3);
      await page.evaluate(() => window.dispose());
      assert.equal(
        await page.evaluate(() =>
          window.firstHeading.hasAttribute("torph-root"),
        ),
        false,
      );
      await page.close();

      const web = await open(markup, elements);
      await web.waitForFunction(
        () => document.querySelectorAll("torph-text [torph-sr]").length === 4,
      );
      assert.equal(await web.textContent("#early [torph-sr]"), "1,234.00");
      assert.ok(
        await web.evaluate(() =>
          Array.from(document.querySelectorAll("torph-text")).every(
            (el) => el.plugins?.length === 1,
          ),
        ),
      );
      await web.click("#solid button");
      await web.click("#update");
      for (const id of ["solid", "lit", "preact"])
        assert.equal(
          await web.textContent("#" + id + " [torph-sr]"),
          "Following",
        );
      const burst = await web.evaluate(async () => {
        const el = document.createElement("torph-text");
        el.value = "A";
        document.body.append(el);
        let starts = 0;
        el.addEventListener("torph-start", () => starts++);
        await Promise.resolve();
        for (let i = 1; i <= 100; i++) el.value = String(i);
        await Promise.resolve();
        const value = el.querySelector("[torph-sr]")?.textContent;
        el.remove();
        return { starts, value };
      });
      assert.deepEqual(burst, { starts: 1, value: "100" });
      await web.emulateMedia({ reducedMotion: "reduce" });
      const instant = await web.evaluate(async () => {
        const el = document.createElement("torph-text");
        let starts = 0;
        el.addEventListener("torph-start", () => starts++);
        el.value = "FIRST";
        document.body.append(el);
        await Promise.resolve();
        el.value = "SECOND";
        await Promise.resolve();
        return [
          el.textContent,
          starts,
          el.getAnimations({ subtree: true }).length,
        ];
      });
      assert.deepEqual(instant, ["SECOND", 0, 0]);
      await web.close();

      const reduced = await open(server, angular, "reduce");
      await reduced.waitForFunction(() => window.demo);
      await reduced.click("button");
      await reduced.waitForFunction(
        () => document.querySelector("h1").textContent === "1,246.00",
      );
      assert.equal(await reduced.evaluate(() => window.demo.starts), 0);
      await reduced.close();
      assert.deepEqual(errors, []);
      console.log(
        engine.name(),
        browser.version(),
        "Angular AOT, hydration, signals, callbacks, destroy, reduced motion, Solid, Preact, Lit, late registration, 100 synchronous writes → 1 start passed",
      );
    } catch (e) {
      console.error(errors);
      throw e;
    }
  } finally {
    await browser.close();
  }
}
