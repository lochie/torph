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

## Rich text

```ts
import { createRichText } from "torph/rich-text";

const rich = createRichText(element);
const read = { key: "read", text: "Read the" };
const guide = { key: "docs", tag: "a", href: "/docs", text: "guide" } as const;
rich.update([read, guide]);

// On a later action
rich.update([read, { key: "new", tag: "strong", text: "new" }, guide]);

// On unmount
rich.destroy();
```

Use a dedicated container. Each part gets a unique, stable key and moves as an inline block. Use one part per word for independent movement. Adjacent parts have a space unless the latter sets `spaceBefore: false`. Supported tags are `span` (default), `strong`, `em`, `mark`, `code` and `a`. Style them with CSS. Text is literal. Links accept HTTP(S), mail, phone and relative destinations resolving to these protocols.

Plain closing punctuation with `spaceBefore: false` travels with the preceding word, outside its semantic tag. Give repeated punctuation distinct keys. Use `motion: "arc"` to bend the paths or `motion: "cascade"` to stagger the words within the same duration. Use `motion: "wave"` to lift words in sequence. With `motion: "fold"`, inserted words and those whose text or tag changed turn over. Unchanged neighbours slide into place as needed. The default is `"glide"`.

Keep the same key when moving between `span`, `em` and `strong`. The text node survives and the browser interpolates changes to color, weight, oblique angle and compatible variable-font axes. Use the same axis tags in every style for continuous interpolation. For example, with a font supporting both axes, set `font-variation-settings: "slnt" 0, "wght" 400` normally and `"slnt" -10, "wght" 350` for emphasis. Set `font-style: normal` when controlling slant directly.

The first update renders immediately. Later updates move retained parts and reveal new text. Removed parts disappear immediately by default. Set `exit: "fade"` to fade a non-interactive visual copy at the old position. The copy leaves on a new update, scroll, resize or teardown. Keep the key and tag to preserve the same node, focus, event listeners and selection endpoints inside retained text nodes. Removing a link or changing its tag replaces that node. The controller accepts `motion`, `exit`, `duration`, `ease`, `disabled` and `respectReducedMotion`. Destruction cancels motion and leaves the final content readable.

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
