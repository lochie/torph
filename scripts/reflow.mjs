import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { chromium, webkit } from "playwright";

const source = await readFile(
  new URL("../packages/torph/dist/reflow/index.mjs", import.meta.url),
  "utf8",
);
for (const engine of [chromium, webkit]) {
  const browser = await engine.launch({
    executablePath: process.env[engine.name().toUpperCase() + "_PATH"],
  });
  try {
    const page = await browser.newPage();
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.route("**/*", (route) =>
      route.request().url().endsWith("/reflow.mjs")
        ? route.fulfill({ contentType: "text/javascript", body: source })
        : route.fulfill({
            contentType: "text/html",
            body: `<!doctype html><meta charset="utf-8"><style>p{font:30px/1.5 Arial;width:610px;margin:40px}</style>
 <p>The tide turns and the tide returns to the same quiet shore.</p>`,
          }),
    );
    await page.goto("http://torph.test/");
    await page.evaluate(async () => {
      const { createReflow } = await import("/reflow.mjs");
      const p = document.querySelector("p"),
        original = p.firstChild;
      const reflow = createReflow(p, { duration: 1000, ease: "linear" });
      const layer = () => document.querySelector("[torph-reflow]");
      const check = (condition, msg) => {
        if (!condition) throw Error(msg);
      };
      const box = (node, start = 0, end = node.length) => {
        const range = document.createRange();
        range.setStart(node, start);
        range.setEnd(node, end);
        const r = range.getBoundingClientRect();
        return [r.x, r.y, r.width, r.height];
      };
      const expected = () =>
        [...p.textContent.matchAll(/\S+/gu)].map((m) =>
          box(original, m.index, m.index + m[0].length),
        );
      const rendered = () =>
        [...layer().children].map((el) => box(el.firstChild));
      function compare(a, b, phase) {
        check(a.length === b.length, phase + " count");
        const delta = Math.max(
          ...a.flatMap((r, i) => r.map((v, j) => Math.abs(v - b[i][j]))),
        );
        check(delta < 1, phase + " drift " + delta);
      }
      const seek = (ms) => {
        for (const a of document.getAnimations()) {
          a.pause();
          a.currentTime = ms;
        }
      };
      const next = () => new Promise(requestAnimationFrame);
      const old = expected();
      p.style.width = "310px";
      await next();
      await next();
      check(
        layer()?.inert && layer().getAttribute("aria-hidden") === "true",
        "observer and accessibility",
      );
      const target = expected();
      check(old.at(-1)[1] !== target.at(-1)[1], "no line change");
      seek(0);
      compare(rendered(), old, "start");
      seek(999.99);
      compare(rendered(), target, "end");
      seek(360);
      const mid = rendered();
      p.style.width = "610px";
      check(reflow.refresh(), "reverse");
      seek(0);
      compare(rendered(), mid, "interruption");
      seek(999.99);
      compare(rendered(), old, "reverse end");
      for (const a of document.getAnimations()) a.finish();
      await next();
      await next();
      check(
        !layer() &&
          p.firstChild === original &&
          getComputedStyle(p).opacity === "1",
        "settled",
      );
      const details = document.createElement("details");
      const toggled = () =>
        new Promise((resolve) =>
          details.addEventListener("toggle", resolve, { once: true }),
        );
      p.before(details);
      details.append(p);
      p.style.width = "480px";
      const initial = toggled();
      details.open = true;
      await initial;
      await next();
      await next();
      reflow.refresh();
      reflow.cancel();
      for (const size of [260, 480, 260]) {
        p.style.width = size + "px";
        await next();
        await next();
        check(layer(), "accordion resize " + size);
        seek(999.99);
        compare(rendered(), expected(), "accordion landing " + size);
      }
      const closed = toggled();
      details.open = false;
      await closed;
      await next();
      await next();
      check(!layer(), "hidden accordion cleanup");
      const opened = toggled();
      details.open = true;
      await opened;
      await next();
      await next();
      check(!layer() && p.firstChild === original, "accordion baseline");
      details.before(p);
      details.remove();
      p.style.width = "300px";
      reflow.refresh();
      p.dispatchEvent(new Event("pointerdown"));
      check(!layer(), "pointer");
      getSelection().selectAllChildren(p);
      p.style.width = "610px";
      check(
        !reflow.refresh() && getSelection().toString() === original.data,
        "selection",
      );
      getSelection().removeAllRanges();
      await next();
      await next();
      reflow.refresh();
      p.style.fontSize = "47px";
      check(reflow.refresh(), "text scaling");
      seek(999.99);
      compare(rendered(), expected(), "scaled landing");
      reflow.cancel();
      p.style.zoom = "1.25";
      if (reflow.refresh()) {
        seek(999.99);
        compare(rendered(), expected(), "zoom landing");
      }
      reflow.cancel();
      p.style.zoom = "1";
      p.style.fontFamily = "LateReflow, Arial";
      reflow.refresh();
      reflow.cancel();
      const lateFont = new FontFace(
        "LateReflow",
        'local("Courier New"), local("Liberation Mono"), local("DejaVu Sans Mono")',
      );
      document.fonts.add(lateFont);
      await lateFont.load();
      await document.fonts.ready;
      await next();
      await next();
      check(layer(), "late font");
      seek(999.99);
      compare(rendered(), expected(), "font landing");
      reflow.cancel();
      p.style.fontFamily = "Arial";
      p.textContent = "A replacement starts with a new baseline.";
      await next();
      await next();
      check(!layer() && p.style.opacity === "", "new text");
      p.style.width = "280px";
      check(reflow.refresh(), "after replacement");
      reflow.destroy();
      check(
        !layer() && !reflow.refresh() && !document.getAnimations().length,
        "destroy",
      );
      p.style.cssText = "font:26px/1.5 Arial;width:580px;margin:auto";
      p.innerHTML =
        '<strong>Rich</strong> words <em>move</em> <a href="#here">together</a> and <mark>stay</mark> in inter<em>rupt</em>ion.<br>Try <code>code</code> as well.';
      const anchor = p.querySelector("a");
      const rich = createReflow(p);
      p.style.width = "290px";
      check(rich.refresh(), "rich layout");
      seek(0);
      const words = [...layer().children];
      const face = (token) =>
        getComputedStyle(words.find((w) => w.textContent === token));
      check(
        face("Rich").fontWeight === "700" &&
          face("move").fontStyle === "italic",
        "emphasis",
      );
      check(
        face("together").textDecorationLine.includes("underline") &&
          face("together").color === getComputedStyle(anchor).color,
        "link style",
      );
      check(
        face("stay").backgroundColor ===
          getComputedStyle(p.querySelector("mark")).backgroundColor,
        "highlight",
      );
      check(
        face("code").fontFamily ===
          getComputedStyle(p.querySelector("code")).fontFamily,
        "code",
      );
      check(
        !layer().querySelector("a") &&
          words.find((w) => w.textContent === "interruption.").children
            .length === 3,
        "mixed word",
      );
      check(
        words.some((w) =>
          w
            .getAnimations()
            .some((a) => a.effect.getTiming().easing.includes("0.19")),
        ),
        "Torph ease",
      );
      function checkSeparation(words, t) {
        const boxes = words
          .filter((w) => Number(getComputedStyle(w).opacity) > 0.001)
          .map((w) => {
            const range = document.createRange();
            range.selectNodeContents(w);
            return range.getBoundingClientRect();
          });
        check(boxes.length > 2, "visible words");
        boxes.forEach((a, i) => {
          for (const b of boxes.slice(i + 1)) {
            check(
              Math.min(a.right, b.right) - Math.max(a.left, b.left) < 0.2 ||
                Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) < 0.2,
              "collision at " + t,
            );
          }
        });
      }
      for (let t = 0; t < 400; t += 4) {
        seek(t);
        checkSeparation(words, t);
      }
      anchor.focus();
      check(
        !layer() &&
          p.querySelector("a") === anchor &&
          document.activeElement === anchor,
        "link focus",
      );
      p.style.width = "580px";
      check(!rich.refresh(), "keep focus visible");
      anchor.blur();
      rich.destroy();
      p.innerHTML = "<button>Interactive control</button> text";
      const interactive = createReflow(p);
      p.style.width = "150px";
      check(!interactive.refresh() && !layer(), "control fallback");
      interactive.destroy();
      p.textContent = "One two three four five six seven";
      p.style.fontSize = "25px";
      for (const motion of ["arc", "cascade", "orbit", "fade"]) {
        p.style.width = "500px";
        const controller = createReflow(p, { motion });
        const source = box(p.firstChild, p.textContent.lastIndexOf("seven"));
        p.style.width = "165px";
        check(controller.refresh(), motion + " resize");
        const last = layer().lastElementChild;
        const path = last
          .getAnimations()
          .map((anim) => anim.effect.getKeyframes())
          .find((frames) => frames[0].transform);
        check(
          motion === "fade" ? path.length === 2 : path.length > 4,
          motion + " path",
        );
        const hasFade = [...layer().children].some((word) =>
          word
            .getAnimations()
            .some((a) =>
              a.effect.getKeyframes().some((f) => f.opacity !== undefined),
            ),
        );
        check(hasFade === (motion === "fade"), motion + " opacity");
        seek(0);
        compare([box(last.firstChild)], [source], motion + " start");
        seek(119);
        const mid = box(last.firstChild);
        p.style.width = "500px";
        check(controller.refresh(), motion + " reversal");
        seek(0);
        compare(
          [box(layer().lastElementChild.firstChild)],
          [mid],
          motion + " continuity",
        );
        if (motion !== "fade")
          check(
            [...layer().children].every(
              (w) => getComputedStyle(w).opacity === "1",
            ),
            motion + " reversal opacity",
          );
        seek(399.999);
        compare(
          [box(layer().lastElementChild.firstChild)],
          [source],
          motion + " landing",
        );
        controller.destroy();
      }
      for (const motion of ["arc", "cascade", "orbit"]) {
        p.style.width = "500px";
        const options = { motion: "fade" };
        const controller = createReflow(p, options);
        p.style.width = "165px";
        check(controller.refresh(), "start fade");
        seek(55);
        const before = [...layer().children].map((w) =>
          Number(getComputedStyle(w).opacity) === 0 ? null : box(w.firstChild),
        );
        check(before.includes(null), "mid-crossing");
        options.motion = motion;
        p.style.width = "500px";
        check(controller.refresh(), "switch from fade");
        const switched = [...layer().children];
        for (const ms of [0, 3, 10, 20, 55, 110, 190, 290, 399]) {
          seek(ms);
          checkSeparation(switched, ms);
          check(
            switched.every((w) => getComputedStyle(w).opacity === "1"),
            motion + " after fade",
          );
          if (ms === 0)
            before.forEach((rect, i) => {
              if (rect)
                compare(
                  [box(switched[i].firstChild)],
                  [rect],
                  motion + " handoff",
                );
            });
        }
        controller.destroy();
      }
      p.style.width = "165px";
      window.flow = createReflow(p, { motion: "arc" });
    });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.evaluate(async () => {
      await new Promise(requestAnimationFrame);
      const p = document.querySelector("p");
      p.style.width = "600px";
      if (window.flow.refresh() || document.querySelector("[torph-reflow]"))
        throw Error("reduced motion");
      window.flow.destroy();
    });
    assert.deepEqual(errors, []);
    console.log(
      engine.name(),
      "reflow rich text, path separation, geometry, reversal, selection, text scaling, cleanup and reduced motion passed",
    );
  } finally {
    await browser.close();
  }
}
