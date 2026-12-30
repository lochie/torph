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

### Portal

Choose one effect per label. Each uses Torph's configured easing and duration.

```tsx
import { through, wrap, fold } from "torph/plugins/portal";

<TextMorph plugins={[through()]}>{time}</TextMorph>;
<TextMorph plugins={[wrap()]}>{heading}</TextMorph>;
<TextMorph plugins={[fold()]}>{message}</TextMorph>;
```

- `through()` moves text through a letter opening or the space between words. A time such as `08:01` pivots around the colon.
- `wrap()` moves text across opposite edges. Explicit line breaks let each row move separately.
- `fold()` folds changed letters along a crease. Longer text folds by word.

Rapid updates speed up the current transition up to 3× and retain only the latest destination. The accessible text updates immediately. You can also use `portal({ mode: "through" })`, `portal({ mode: "wrap" })` or `portal({ mode: "fold" })`.

For paired openings, import `portal` from the same entry point. Use `portal()` for downward travel or `portal({ direction: "up" })` to reverse it. Set `color` for both rims and `destination` for a separate exit color. Leave space above and below the label.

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
