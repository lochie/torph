# Torph

Dependency-free animated text morphing component for React, Vue, Svelte, and vanilla JavaScript.

## Installation

```bash
npm install torph
# or
pnpm add torph
# or
yarn add torph
```

## Usage

```tsx
import { TextMorph } from "torph/react";

<TextMorph>{saved ? "Saved" : "Saving"}</TextMorph>;
```

```vue
<TextMorph :text="text" />
<!-- import { TextMorph } from "torph/vue" -->
```

```svelte
<TextMorph {text} />
<!-- import { TextMorph } from "torph/svelte" -->
```

```js
import { TextMorph } from "torph";

const morph = new TextMorph({ element: document.getElementById("status") });
morph.update("Hello World");
```

## Plugins

A plugin changes how text is cut up and how it moves. Each builds on `classic()`, torph's own look, and changes only what it's about:

```tsx
import { mask } from "torph/plugins/mask";

<TextMorph plugins={[mask()]}>{headline}</TextMorph>;
```

Try `LISTEN` → `SILENT`. Weave sends letters along staggered arcs. Flock separates crossing letters into lanes, leaning into turns and nudging nearby letters as it passes.

```js
import { weave } from "torph/plugins/weave";
import { flock } from "torph/plugins/flock";

weave({ height: 0.55 }); // Maximum arc height in line heights
flock({ height: 1.3 }); // Maximum clearance in line heights
```

Both plugins follow individual letters by default, including moves between words. Repeated letters match in reading order. Text containing digits uses Torph's usual matching to preserve numeric slots. Pass `letters: false` to use Torph's usual grouping for a word swap like `Design Code` → `Code Design`.

Flock works best on short labels like `SCHOOL MASTER` → `THE CLASSROOM`. Each play varies the lane order, timing and curvature. Set `seed` to an integer for repeatable paths. Reversing mid-flight retraces the current paths.

Flock checks the space between rotated letter boxes throughout each keyframe interval. Fonts with overhanging glyphs can draw outside those boxes. If a flight would shrink a letter below 30%, clearance is zero, or more than 64 non-space text boxes survive, Flock fades between the two layouts instead.

Plugin authors can set `joinRuns: false` to move adjacent segments independently during a morph while retaining plain text at rest. Shaped glyphs still move together. The optional `plan(paths, ctx)` hook receives surviving boxes with their start and end coordinates in local pixels. Store paths in per-morph `ctx.state` and call `ctx.include(box)` to run `persist` for a stationary neighbour. No additional DOM measurements are needed.

See every plugin moving on the [plugins page](https://torph.dev/plugins).

## Documentation

Options, numbers, plugins and writing your own are at [torph.dev/docs](https://torph.dev/docs).

## Found this useful?

Follow me on [Twitter](https://twitter.com/lochieaxon).

## Other projects

You might also like:

- [number-flow](https://number-flow.barvian.me/) - Animated number component by [Maxwell Barvian](https://x.com/mbarvian).
- [easing.dev](https://easing.dev) - Easily create custom easing graphs.

## Acknowledgements

- Thanks to [Alex](https://x.com/alexvanderzon) for assistance with the site design.
- Thanks to [Pugson](https://x.com/pugson) for putting up with my bullshit.
- Thanks to [Benji](https://x.com/benjitaylor) for coining the `Torph` name and outlining the method in [Family Values](https://benji.org/family-values#:~:text=This%20effect%20is,0.5x).

## License

MIT
