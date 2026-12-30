import { chromium, webkit } from "playwright";
import { readFile, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { resolve } from "node:path";
import { cpus, platform, arch } from "node:os";
import assert from "node:assert/strict";

const samples = Number(process.env.BENCH_SAMPLES ?? 3);
assert.ok(Number.isInteger(samples) && samples > 0);
const engines = [chromium, webkit].filter(
  (e) => !process.env.BENCH_ENGINE || e.name() === process.env.BENCH_ENGINE,
);
const effects = ["classic", "scramble"].filter(
  (e) => !process.env.BENCH_EFFECT || e === process.env.BENCH_EFFECT,
);
assert.ok(
  engines.length && effects.length,
  "Unknown BENCH_ENGINE or BENCH_EFFECT",
);
const builds = [process.argv[2] ?? ".", ...process.argv.slice(3, 4)];
const bundles = await Promise.all(
  builds.map(async (path) => {
    const file = (name) =>
      readFile(resolve(path, "packages/torph/dist", name), "utf8");
    const core = await file("index.mjs"),
      scramble = await file("plugins/scramble/index.mjs");
    return {
      core,
      scramble,
      hash: createHash("sha256").update(core).update(scramble).digest("hex"),
    };
  }),
);
const report = {
  samples,
  hardware: [platform(), arch(), cpus()[0]?.model, cpus().length],
  builds: bundles.map((b) => b.hash),
  runs: [],
};
const quantile = (a, p) =>
  [...a].sort((a, b) => a - b)[Math.ceil(a.length * p) - 1];
const median = (a) => {
  const values = [...a].sort((a, b) => a - b);
  return (
    (values[Math.floor((values.length - 1) / 2)] +
      values[Math.floor(values.length / 2)]) /
    2
  );
};

async function measure(browser, version, effect, profile) {
  const page = await browser.newPage({
    viewport: { width: 1024, height: 820 },
    reducedMotion: "no-preference",
  });
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  try {
    const bundle = bundles[version];
    await page.route("**/*", (route) => {
      const path = new URL(route.request().url()).pathname;
      return path === "/"
        ? route.fulfill({
            contentType: "text/html",
            body: `<!doctype html><script type="importmap">{"imports":{"torph":"/core"}}</script><style>body{display:grid;grid-template-columns:repeat(4,1fr);font:32px/2 system-ui}</style>`,
          })
        : route.fulfill({
            contentType: "text/javascript",
            body: path === "/core" ? bundle.core : bundle.scramble,
          });
    });
    await page.goto("http://torph.test/");
    await page.evaluate(async (effect) => {
      const { TextMorph } = await import("torph");
      const { scramble } = await import("/scramble");
      const plugins = effect === "scramble" ? [scramble()] : undefined;
      const labels = Array.from({ length: 16 }, () => {
        const element = document.createElement("span");
        document.body.append(element);
        const morph = new TextMorph({ element, plugins });
        morph.update("BREEZE");
        return { morph, element };
      });
      const frame = requestAnimationFrame.bind(window);
      const next = () => new Promise(frame);
      const words = ["MOTION", "PLANET", "SPRING", "BREEZE"];
      const settled = () =>
        labels.every(
          ({ element }) =>
            element.querySelector("[torph-text]")?.textContent === "BREEZE",
        ) && !document.getAnimations().length;
      window.trial = async (profile) => {
        let callbacks = 0;
        if (profile)
          window.requestAnimationFrame = (fn) =>
            frame((t) => {
              callbacks++;
              fn(t);
            });
        const frames = [],
          updates = [];
        let last = await next();
        const sample = async () => {
          const t = await next();
          frames.push(t - last);
          last = t;
        };
        for (const text of words) {
          const started = performance.now();
          for (const { morph } of labels) morph.queue(text);
          await Promise.resolve();
          void document.body.offsetWidth;
          updates.push(performance.now() - started);
          for (let i = 0; i < 6; i++) await sample();
        }
        for (let i = 0; !settled() && i < 120; i++) await sample();
        if (!settled() || document.querySelector("[torph-exiting]"))
          throw new Error("Unsettled workload");
        window.requestAnimationFrame = frame;
        return { frames, updates, callbacks: profile ? callbacks : null };
      };
      await document.fonts.ready;
      await window.trial(false);
    }, effect);
    const cdp =
      profile && browser.browserType() === chromium
        ? await page.context().newCDPSession(page)
        : null;
    const heap = async () => {
      if (!cdp) return null;
      await cdp.send("HeapProfiler.collectGarbage");
      return (await cdp.send("Runtime.getHeapUsage")).usedSize;
    };
    const before = await heap();
    const events = { Layout: 0, Paint: 0, UpdateLayoutTree: 0 };
    if (cdp) {
      cdp.on("Tracing.dataCollected", ({ value }) => {
        for (const e of value)
          if (e.ph === "X" && Object.hasOwn(events, e.name)) events[e.name]++;
      });
      await cdp.send("Tracing.start", {
        categories: "devtools.timeline",
        transferMode: "ReportEvents",
      });
    }
    const data = await page.evaluate((p) => window.trial(p), profile);
    if (cdp) {
      const done = new Promise((resolve) =>
        cdp.once("Tracing.tracingComplete", resolve),
      );
      await cdp.send("Tracing.end");
      await done;
    }
    const heapDelta = cdp ? (await heap()) - before : null;
    assert.deepEqual(errors, []);
    return {
      engine: browser.browserType().name(),
      browser: browser.version(),
      version,
      effect,
      profile,
      ...data,
      heapDelta,
      events: cdp ? events : null,
    };
  } finally {
    await page.close();
  }
}

for (const engine of engines) {
  const browser = await engine.launch({
    executablePath: process.env[engine.name().toUpperCase() + "_PATH"],
  });
  try {
    for (const effect of effects) {
      for (let i = 0; i <= samples; i++) {
        const order = bundles.map((_, i) => i);
        if (i % 2) order.reverse();
        for (const version of order)
          report.runs.push(
            await measure(browser, version, effect, i === samples),
          );
      }
      for (const v of bundles.keys()) {
        const runs = report.runs.filter(
          (r) =>
            r.version === v &&
            r.effect === effect &&
            r.engine === engine.name(),
        );
        const profile = runs.pop();
        console.log(
          engine.name(),
          effect,
          v,
          JSON.stringify({
            updateMs: median(runs.flatMap((r) => r.updates)),
            p95: median(runs.map((r) => quantile(r.frames, 0.95))),
            above25: runs.flatMap((r) => r.frames).filter((t) => t > 25).length,
            callbacks: profile.callbacks,
            events: profile.events,
            heapDelta: profile.heapDelta,
          }),
        );
      }
    }
  } finally {
    await browser.close();
  }
}
await writeFile(
  process.env.BENCH_OUTPUT ?? "benchmarks/rendering.json",
  JSON.stringify(report, null, 2) + "\n",
);
