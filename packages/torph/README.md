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

### Choreography

Pick a plugin for each phase. In `DREAM` → `MADE!`, Wave brings in the exclamation mark, Squash moves the matching letters and Dissolve removes the R.

```js
import { TextMorph, scale } from "torph";
import { choreography } from "torph/plugins/choreography";
import { wave } from "torph/plugins/wave";
import { squash } from "torph/plugins/squash";
import { dissolve } from "torph/plugins/dissolve";

const plugins = [choreography({
  enter: wave(),
  persist: squash(),
  exit: dissolve(),
  decorate: scale(),
})];

const morph = new TextMorph({ element, plugins });
morph.update("DREAM");
button.onclick = () => morph.update("MADE!");
```

- Omitted phases use Classic. Torph's default easing applies unless you set an ease on the morph. A hook can still specify its own timing.
- `persist` controls matching, whole-value segmentation, number kinds and optional route planning. A phase requesting letters enables letter splitting for plain text. A plugin that replaces or groups text can change which phases run.
- `enter` and `exit` supply their respective movement and run hooks. A missing hook falls back to the matching kind's own motion or the engine. A slot requested by one phase applies to that kind throughout.
- `decorate` accepts a plugin or an array, for example `[scale(), trend()]` with Trend imported separately. Only decoration hooks run alongside the movement. Effects writing the same CSS property can override one another. Reuse an instance to share its state across phases within a morph.
- With Shared Text installed, pass the same list to `createSharedText({ plugins })` or to an individual transition. With the optional Flock or Weave plugin and its matching engine support installed, try `persist: flock()` or `persist: weave()`. Their routes cover surviving letters. Independently entering or leaving letters can cross those paths.
- Run `node scripts/choreography.mjs` after building with Playwright Chromium and WebKit installed. The script also exercises Shared Text, Flock and Weave when present.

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
