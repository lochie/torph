# Torph performance

Baseline: upstream commit `d79a5aa63226acf97d49c3e34fafb2e85c07b026`.
Branch: `swift`. Each run writes `results.json` here, with the browser version, hardware, bundle hashes, operation counts, and every timing sample. It is ignored by git, since it records the machine that produced it.

## Results

Median of nine measurements per version, with two discarded warmups per version. Versions alternate order and run in fresh browser pages. Times measure synchronous update work and a final layout flush, excluding animation playback and intentional frame waits.

| Scenario                                  |  Baseline | Optimized | Less processing time |
| ----------------------------------------- | --------: | --------: | -------------------: |
| Mount 60 components                       |  31.50 ms |  18.90 ms |                40.0% |
| Update 60 settled components              | 296.15 ms |  38.45 ms |                87.0% |
| Update 60 components on successive frames | 520.25 ms |  53.90 ms |                89.6% |
| Reorder 180 words, 30 diffs               |  18.90 ms |  18.90 ms |                 0.0% |
| Match 600 tokens, 30 LCS calls            |  51.80 ms |  41.80 ms |                19.3% |

The update rows average eight batches within each measurement. These are workload-specific local results, not a claim about every page or frame rate. The word-reordering result is effectively unchanged. Even the optimized 60-component update exceeds a 16.7 ms frame budget on this machine.

Instrumentation runs separately from timing. Across eight settled update batches, animations fall from 11,520 to 3,360 (70.8% fewer), explicit element removals from 10,480 to 480 (95.4% fewer), and computed-style reads from 53,440 to 44,800 (16.2% fewer). Initial rendering performs zero engine geometry or computed-style reads, compared with 2,800 and 2,680 respectively. The browser still performs its normal layout when the page is displayed.

## What changed

- Initial rendering builds the DOM without running the FLIP measurement and animation setup.
- Reconciliation keeps surviving elements and unchanged text nodes attached, moving elements only when needed.
- Stationary, fully opaque text receives no replacement transform animation.
- Animation state is captured before starting new animations, and each snapshot reads computed style once.
- LCS uses a contiguous typed array and consumes matching prefixes without allocating a matrix for them. Forward tie-breaking remains unchanged.

Public options, animation durations, easing, accessible text, numeric slots, and interrupted motion are preserved. Container width and height animation remains part of Torph's existing layout behavior.

## Repeat the checks

From the repository root, with Node and pnpm 9.10.0 available:

```sh
pnpm install --frozen-lockfile
pnpm benchmark --capture-baseline main
pnpm test
pnpm typecheck
pnpm lint
pnpm build
pnpm test:browser
pnpm benchmark --check
```

The baseline is compiled directly from Git, so capturing it does not replace working-tree files. Both versions are built through the library's existing tsup installation with the same settings. Cached bundles stay in the ignored `benchmarks/.cache/` directory; reports are saved in this directory. `--check` fails if any workload is more than 15% slower than the baseline (`BENCH_TOLERANCE` sets the percentage), so capture the baseline from the branch you are merging into. Close unrelated workloads before measuring.

Browser scripts default to installed Chrome; set `BROWSER_CHANNEL` (for example `msedge`) to use another installed browser.

`BENCH_SAMPLES` controls the number of measurements (default 9, minimum 3). Playwright is a pinned development dependency. The benchmarks reuse the library's tsup dependency; the published library still has no runtime dependencies.

## Correctness

290 unit and integration tests pass, including operation-budget regressions and LCS comparison with exhaustive subsequences over 400 deterministic generated pairs. The library typecheck and build pass. Library lint has no errors or warnings; site lint has eight existing warnings.

`browser-regressions.json` records eleven differential browser cases: tag replacement, labels, word splitting, grouped replacements, multiple lines, empty values, caret updates, center/right alignment, transformed ancestors, and author-defined CSS width. They compare initial and interrupted animation geometry and opacity within 0.05 px, and verify text, live-ID uniqueness, accessible text, exit cleanup, and teardown. The recorded maximum difference is zero in every case. This is automated geometry verification in Edge; Safari, Firefox, and device-level frame profiling have not been run.

## Local preview

Run the library watcher and the docs server in separate terminals:

```sh
pnpm watch
```

```sh
pnpm site:dev
```

- Demo: <http://localhost:3000>
- Testbench: <http://localhost:3000/testbench>
- Examples: <http://localhost:3000/examples>

## Rendering while text changes

Run `pnpm build`, then `pnpm benchmark:render` from the workspace root with Playwright Chromium and WebKit installed. To compare two already built workspaces run `node scripts/rendering.mjs ../baseline ../candidate`. Set `BENCH_SAMPLES` for the number of timing runs per version (default 3) and `BENCH_OUTPUT` to change the output file. Optional `CHROMIUM_PATH` and `WEBKIT_PATH` select local browser executables. The runner serves built modules entirely through Playwright interception.

Each fresh page warms up with the full sequence. Sixteen visible labels receive four queued changes six frames apart, then settle back to BREEZE. An unfinished animation, leftover exiting element or uncaught page error fails the run. The order alternates across timing samples.

- `updateMs` is the median time per batch of 16 labels including the microtask and a forced layout.
- `p95` is the median of the runs’ 95th-percentile animation frame intervals, in milliseconds. These intervals include frame scheduling and page work. They do not measure display presentation or GPU time.
- `above25` counts intervals longer than 25 ms across all timing runs. Use raw intervals in `benchmarks/rendering.json` for rates.
- A separate instrumented pass counts executed requestAnimationFrame callbacks, excluding the sampling loop. Chromium also reports Layout, UpdateLayoutTree and Paint trace event counts and the change in used JavaScript heap bytes between two forced collections. These are single samples. They cannot establish a leak or peak memory. WebKit leaves unsupported metrics null.

The report records browser versions, machine details, build digests and raw samples. Keep comparisons on the same machine under comparable load.

Use `BENCH_ENGINE=webkit` or `BENCH_ENGINE=chromium` to isolate a browser, and `BENCH_EFFECT=scramble` or `BENCH_EFFECT=classic` to isolate an effect.

## Plugin coverage

Run `pnpm build` then `pnpm benchmark:all` in the workspace root. This runs the rendering benchmark above and the plugin suite. Both use local builds. No plugin imports the test runner.

`pnpm benchmark:plugins` discovers every direct `./plugins/<name>` export in the package manifest. It imports the corresponding ESM factory and exercises two labels with one plugin instance in Chromium and WebKit. New plugins join the suite automatically when exported. The runner expects the camelCase version of the entry name. Add representative inputs to `scripts/plugin-page.mjs` for special data formats, and additional option combinations to `scripts/plugins.mjs`.

The suite checks playback, interruption, the final accessible value, visible text where plain text is restored, cancellation on destroy and reduced motion. The scheduled build receives 100 calls per label before the final frame. A build without that API receives one queued target. The test also drives magnetic pointer events and inspects glyph paths when those plugins are installed.

A separate workload drives 16 labels over 24 frames with the same four text updates per animated label in each version. The report records executed animation frame callbacks and the largest number outstanding at once. The sampling loop bypasses instrumentation. Only the mixed workload and rendering benchmark use matched inputs across versions. Individual plugin frame samples include instrumentation, so use them as diagnostics.

```sh
node scripts/plugins.mjs ../before ../after
PLUGIN_CORE=../after PLUGIN_OUTPUT=benchmarks/legacy.json node scripts/plugins.mjs ../before
PLUGINS=scramble,rows BENCH_ENGINE=webkit node scripts/plugins.mjs
```

The comparison requires matching plugin exports. `PLUGIN_CORE` runs the older plugins against a replacement core. Old plugins and independent Frame Batching can still request frames separately. Use `STRICT_SHARED=1` for fully integrated builds to assert a single pending frame across the participating plugins. The default report goes to `benchmarks/plugins.json`. Any failure exits with a nonzero status.
