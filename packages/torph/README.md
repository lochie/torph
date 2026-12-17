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

## Hinge

```ts
import { TextMorph } from "torph";
import { hinge } from "torph/plugins/hinge";

const element = document.querySelector<HTMLElement>("#score")!;
const score = new TextMorph({ element, plugins: [hinge()] });
score.update("2 – 1");
score.update("2 – 2");
```

- `hinge()` or `hinge({ variant: "smooth" })` applies the morph's easing once across the turn. Changes start together, without seams, bounce or reflections.
- `hinge({ variant: "mechanical" })` uses separate timings for the two halves, a visible hinge, stagger, reflections and a small rebound. The host still controls duration and travel easing.
- Both variants accept the same overrides. For a departure board, try `hinge({ variant: "mechanical", flips: 3, glyphs: "0123456789" })`.

Each grapheme keeps its position, including spaces. Only changed positions turn.
Use a monospaced font for fixed-width cells. If a font joins adjacent characters, set `font-variant-ligatures: none` for independent turns. Choose `data-hinge="airport"`
or `"clock"` for a styled board. Add `data-hinge-seam` on the same element to keep the mechanical seam visible at rest. For plain text, set `--torph-hinge-bg` to an
opaque color matching the surface behind it (defaults to `Canvas`).

- `flips` counts the final turn (default 1, maximum 6). Intermediate faces come from `glyphs` (default A–Z and 0–9). A short pool can yield fewer turns.
- `stagger` delays each changed cell by a share of the duration (smooth 0, mechanical 0.045, total delay capped at 0.5). All cells finish within the morph.
- `bounce` controls the rebound (0–1, smooth 0, mechanical 0.6). Set `lighting: false` to disable moving reflections.
- `onClick` fires per completed turn. To add sound, unlock audio on a user gesture and play a short sample in this callback. The plugin itself creates no audio context. In framework wrappers, keep the same callback reference between renders unless you intend to replace it. A new reference rebuilds the morph.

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
