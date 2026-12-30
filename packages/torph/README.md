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

### Avoiding collisions

Use `plugins: [avoid()]` for letters alone. To route around a button, pass the actual element.

```ts
import { TextMorph } from "torph";
import { avoid } from "torph/plugins/avoid";

const button = document.querySelector("#buy");
const label = new TextMorph({
  element,
  plugins: [avoid({ obstacles: button ? [button] : [] })],
});
```

- `debug: true` outlines letters involved in predicted crossings while they animate. Red indicates direct conflicts, green a detour and amber a fallback fade. Debug is off by default.
- `mode: "detect"` keeps the straight path for comparison. The default `"avoid"` verifies two candidate directions when needed.
- `onReport` receives the original counts in `initial`, the chosen `mode` (direct, detour or fade) and the counts of crossings during travel in `letters` and `objects`.
- `obstacles` accepts elements or rectangles with x, y, width and height in local CSS pixels. Shared Text uses viewport coordinates. Each element is measured when a transition starts.
- `bounds` optionally constrains the detour to an element or rectangle. `gap` adds space to the outer lane in CSS pixels. `steps` can be 8, 16 (default) or 24.

Use avoid as the first persist plugin for plain text. The model covers axis-aligned persistent text boxes with shared progress. Numeric slots, entering and exiting glyphs keep their own effects. Keep endpoints clear and use a stationary, unscaled root. Obstacles that move during playback, clipping ancestors and glyph overhang are outside the model. A blocked or oversized group (over 128 letters or 64 obstacles) switches in place with a fade when a detour is needed.
