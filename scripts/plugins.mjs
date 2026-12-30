import { install } from "./plugin-page.mjs";
import { chromium, webkit } from "playwright";
import { readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";

const builds = process.argv.slice(2);
if (!builds.length) builds.push(".");
const engines = [chromium, webkit].filter(
  (e) => !process.env.BENCH_ENGINE || e.name() === process.env.BENCH_ENGINE,
);
assert.ok(engines.length, "Unknown BENCH_ENGINE");
const variants = {
  portal: ["through", "wrap", "fold"],
  magnetic: ["repel"],
  "glyph-morph": ["liquid", "ink"],
  handwriting: ["brush", "pencil"],
  hinge: ["mechanical"],
  "variable-font": ["wave"],
  avoid: ["detect"],
};
const output = process.env.PLUGIN_OUTPUT ?? "benchmarks/plugins.json";
const report = [];
let expected;
const failures = [];
for (const [version, path] of builds.entries()) {
  const pkg = resolve(path, "packages/torph");
  const exports = JSON.parse(
    await readFile(resolve(pkg, "package.json"), "utf8"),
  ).exports;
  const names = Object.keys(exports)
    .filter((n) => /^\.\/plugins\/[\w-]+$/.test(n))
    .map((n) => n.slice(10))
    .sort();
  assert.ok(names.length);
  expected ??= names;
  assert.deepEqual(names, expected, "The builds must expose the same plugins");
  const cases = names
    .flatMap((n) => [n, ...(variants[n] ?? []).map((v) => n + ":" + v)])
    .filter(
      (n) => !process.env.PLUGINS || process.env.PLUGINS.split(",").includes(n),
    );
  assert.ok(cases.length, "No matching plugin");
  const dist = resolve(pkg, "dist");
  const core = process.env.PLUGIN_CORE;
  const filePath = (file) =>
    file === "index.mjs" && core
      ? resolve(core, "packages/torph/dist/index.mjs")
      : resolve(dist, file);
  const digest = createHash("sha256");
  for (const file of [
    "index.mjs",
    ...names.map((n) => "plugins/" + n + "/index.mjs"),
  ])
    digest.update(await readFile(filePath(file)));
  const build = digest.digest("hex");
  for (const engine of engines) {
    const browser = await engine.launch({
      executablePath: process.env[engine.name().toUpperCase() + "_PATH"],
    });
    try {
      const page = await browser.newPage({ reducedMotion: "no-preference" });
      const errors = [];
      page.on("pageerror", (err) => errors.push(err.message));
      page.on("console", (m) => {
        if (m.type() === "error") errors.push(m.text().slice(0, 200));
      });
      await page.route("**/*", (route) => {
        const file = new URL(route.request().url()).pathname.slice(1);
        if (!file)
          return route.fulfill({
            contentType: "text/html",
            body: '<!doctype html><script type="importmap">{"imports":{"torph":"/index.mjs"}}</script><style>body{font:36px/1.3 system-ui;margin:60px}section{margin:55px;white-space:pre}</style>',
          });
        if (!/^[\w/-]+\.mjs$/.test(file)) return route.abort();
        return route.fulfill({
          path: filePath(file),
          contentType: "text/javascript",
        });
      });
      await page.goto("http://torph.test/");
      await page.evaluate(install, {
        names,
        legacy: !!core,
        strict: process.env.STRICT_SHARED === "1",
      });
      const results = [];
      const mixed = await page.evaluate(() => window.mixed());
      assert.deepEqual(errors.splice(0), []);
      for (const reduced of [false, true]) {
        if (reduced) await page.emulateMedia({ reducedMotion: "reduce" });
        for (const name of cases) {
          try {
            const data = await page.evaluate(
              ([n, r]) => window.testCase(n, r),
              [name, reduced],
            );
            assert.deepEqual(errors.splice(0), []);
            if (!reduced) results.push({ name, ...data });
          } catch (err) {
            const failure = [
              engine.name(),
              version,
              name,
              reduced ? "reduced" : "normal",
              err.message.slice(0, 330),
              ...errors.splice(0),
            ];
            failures.push(failure);
            console.error(failure);
          }
        }
      }
      console.log(
        engine.name(),
        version,
        names.length,
        "plugins",
        results.length,
        "timed cases",
        cases.length,
        "reduced checks",
      );
      report.push({
        engine: engine.name(),
        browser: browser.version(),
        version,
        build,
        legacy: !!core,
        cases,
        mixed,
        results,
      });
      await writeFile(
        output,
        JSON.stringify({ report, failures }, null, 2) + "\n",
      );
    } finally {
      await browser.close();
    }
  }
}
assert.equal(failures.length, 0, "Plugin failures: " + failures.length);
