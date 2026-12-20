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

### Morphing glyphs

```ts
import { TextMorph } from "torph";
import { glyphMorph } from "torph/plugins/glyph-morph";

const morph = new TextMorph({
  element: document.querySelector<HTMLElement>("#title")!,
  plugins: [glyphMorph({ variant: "liquid" })],
});
morph.update("COLD");
morph.update("GOLD");
```

Choose `morph` (default) for direct interpolation, `liquid` for a rounded moving edge or `ink` for a wet stroke that spreads and settles. Unchanged letters keep their IDs. Nearby contours stay aligned as new strokes grow.

By default the plugin traces individual graphemes from the browser font. Wait for your font to load before animating. Results depend on font coverage and approximate the glyph. Contextual shaping, color emoji, custom font axes and complex contours may differ. Spaces and emoji presentation use ordinary text transitions.

For precise input, optionally pass `glyphs`, a map from graphemes to closed SVG paths for the displayed face and weight. Use one contour per path, outer edge first, with holes in corresponding order. The baseline is y = 0 with positive y down. Set `unitsPerEm` to match the font (default 1000). Characters without paths use the browser font. Prefer short labels.

#### Combining motion plugins

Glyph Morph works alone. With the optional Choreography plugin, give the same instance both jobs. `persist` pairs C with G in COLD → GOLD. `decorate` draws the changing outline on that pair.

```ts
import { choreography } from "torph/plugins/choreography";
import { glyphMorph } from "torph/plugins/glyph-morph";

const glyph = glyphMorph({ variant: "ink" });
const plugins = [choreography({ persist: glyph, decorate: glyph })];
```

With the optional Flock plugin, use `plugins: [flock({ letters: false }), glyphMorph()]` directly. Flock supplies the route and leaves letter matching to Glyph Morph. In its default letter mode, Flock can treat C and G as separate departures and arrivals, leaving no shared contour to morph.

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
