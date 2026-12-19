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

## Reflow

Use `torph/reflow` on paragraphs that wrap when a sidebar opens, columns change or a container resizes. Inline emphasis, links, highlights, code and manual line breaks can stay in the original DOM.

```ts
import { createReflow } from "torph/reflow";

const paragraph = document.querySelector<HTMLElement>("#description")!;
const reflow = createReflow(paragraph, { motion: "arc" });
// After a style change that leaves the block size unchanged:
reflow.refresh();
// When unmounting:
reflow.destroy();
```

Choose a `motion` for the whole paragraph. All four modes use Torph’s default easing and duration unless overridden.

| Motion | Behaviour |
| --- | --- |
| `"fade"` (default) | Move directly and fade at crossings. |
| `"arc"` | Words lift together on an upward bow and settle back to full size. |
| `"cascade"` | Rows leave in sequence, with the top row landing as the lower rows take off. |
| `"orbit"` | The upper and lower rows sweep in opposite directions around the paragraph centre. Words stay upright. |

Arc, Cascade and Orbit keep every word at full opacity. Where paths would cross, words shift vertically and temporarily shrink to make room. These are Reflow options, separate from TextMorph plugins.

The controller observes element size and font loads. It uses Torph's default duration and easing and accepts `duration`, `ease`, `disabled` and `respectReducedMotion`. Call `cancel()` to show the final layout immediately. A pointer press, focus or text selection also ends the overlay. Text changes establish a new baseline.

Only `fade` fades a word out before contact and brings it back when the path clears. This fits inside the requested duration. A quick reversal starts from the current positions and, in `fade`, the current opacity. When switching away from `fade`, hidden words can reappear nearby at a smaller size. If there is no space, the native layout takes over. Separation uses text rectangles within a single paragraph, excluding shadows and glyph overhang. Use the default easing or another easing that stays within the 0–1 range.

Use a horizontal text block on an untransformed surface. Put borders and backgrounds on a parent. The temporary, noninteractive layer reproduces common inline styles per word. Ancestor clipping, generated content, continuous backgrounds across spaces and arbitrary CSS effects are outside its scope. Up to 256 whitespace-separated tokens are tracked by position. Editable regions, embedded controls, block children and split words keep native wrapping. Curved motions assume non-overlapping lines in reading order within each column. Call `destroy()` before removing the block.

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
