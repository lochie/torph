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

See every plugin moving on the [plugins page](https://torph.dev/plugins).

## Variable fonts

```ts
import { TextMorph } from "torph";
import { variableFont } from "torph/plugins/variable-font";

const label = new TextMorph({
  element,
  plugins: [variableFont({ variant: "momentum" })],
});
label.update("LISTEN");
label.update("SILENT");
```

Load the variable font before measuring text. Pulse (default) sweeps from light to heavy and back along the letters. Stretch compresses the width before expanding it. Momentum starts narrow, leans into the flight and lands heavy, based on the distance per line height and duration. Set `strength` from 0 to 1 (default) to control the contrast. The low points target weight 100 for Pulse, 110 for Momentum and width 25 for both width effects. Set the peak with `weight` (950), `width` (151) and `slant` (-10) in the font's axis units. Browsers ignore unsupported axes. Static fonts retain ordinary motion.

Italic moves from a fine slanted stroke to heavier ink. Wave carries that change across the moving letters. Use `variableFont({ variant: "wave", from: { wght: 300 }, axes: { CASL: 1 } })` with a font whose CSS declares a resting `"CASL" 0`. The optional `from` supplies starting values for retained letters when you change the resting style. The destination comes from CSS. Custom peaks only apply to axes declared at rest. Each font defines its own axis ranges.

The plugin decorates arriving and moving text. It leaves the path and timing to Torph or another plugin. Place a motion plugin first and add `variableFont()` to the same array. Leave room for wider glyphs on tight paths. Use explicit `font-variation-settings` for custom resting axes.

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
