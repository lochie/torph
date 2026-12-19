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

## Shared text

Use `torph/shared` to move text between components in one document. Keep one controller in a common parent. Give related labels the same `data-shared-id` and wrap the DOM update in `transition`.

```html
<main id="stage">
  <span data-shared-id="title">Build</span>
  <span data-shared-id="title">better</span>
</main>
<button id="toggle">Toggle layout</button>
```

```js
import { createSharedText } from "torph/shared";

const shared = createSharedText();
const stage = document.querySelector("#stage");
const cards = stage.innerHTML;

document.querySelector("#toggle").onclick = () => {
  shared.transition(stage, () => {
    stage.innerHTML = stage.querySelector("h1")
      ? cards
      : '<h1 data-shared-id="title">Build better products</h1>';
  });
};
```

The controller reads descendants of the same stable container before and after the update. Where the browser supports `checkVisibility`, hidden panels are skipped during discovery. Each ID forms an independent group. Repeated IDs merge or split in DOM order. Use distinct IDs for unrelated labels, even if they have identical text. Clicking again mid-flight starts from the visible positions.

For a client-side route change, return a promise from the update that resolves once the destination has rendered. The app controls navigation and focus. A newer capture for the same ID supersedes the older one. Unused captures expire after two seconds. Fetch slow data before starting the transition.

### Explicit timing

When the framework schedules rendering, capture before unmount and play after layout, before paint. For example, call `capture` in a React click handler and `play` in the destination's layout effect. The source can be removed between calls. Both accept one element or an array in reading order.

```js
shared.capture("title", [first, second]);
// Render the next view.
await shared.play("title", heading);
```

- Set `unit` when creating the controller. The default `"letter"` keeps graphemes and joined glyphs together. Use `"word"` for locale-aware segments or `"label"` for a single line of plain text per element. Equal units pair in reading order. Unmatched units fade in or out.
- Matching text moves and changes scale and color. When typefaces change, both faces travel together and crossfade. Use text-only elements, styled inline text or settled Torph roots. Keep icons, backgrounds and controls outside the label.
- Torph's default easing, duration and reduced motion preference apply. Options include `duration`, `ease`, `locale`, `disabled` and `respectReducedMotion`. The third argument to `play` or `transition` sets per-trip options. Spring easing sets its own duration.
- `play` resolves to true on completion. `transition` resolves to true if any group finishes. Skipped and cancelled flights resolve to false. Errors from the update propagate. Use `cancel(id)` for abandoned navigation and `destroy()` when the parent goes away.
- The real destination stays in the accessibility tree. Temporary copies are inert. Scroll, resize, a changed or removed destination and switching on reduced motion stop the animation.
- Use short horizontal labels. Rotated text, units spanning multiple lines and groups exceeding 128 visible units or 1,024 UTF-16 code units per side skip animation. Each label needs a measurable layout. Navigation to a new document is outside the controller's scope.

### Plugins across components

Pass existing Torph plugins in priority order. The first matching animation wins for each kind and phase. All matching decorations run alongside it. Here changed letters blur in or out and scale at the same time. Letters that survive move between components.

```js
import { scale } from "torph";
import { blur } from "torph/plugins/blur";
import { createSharedText } from "torph/shared";

const shared = createSharedText({ plugins: [blur(), scale()] });
await shared.transition(stage, renderDetail);
await shared.transition(stage, renderList, { plugins: [] });
```

A per-trip list replaces the controller list. Omit the list to use the controller settings. An empty list selects the original Shared Text animation. Shared Text keeps its own duration and easing defaults. Individual hooks can choose their own timing. Changing order matters if two plugins implement the same phase. Decorations that animate the same CSS property can override each other.

- Use `words()` or `tokens()` for grouping, `caseless()` to match across case changes and `odometer()` for rolling figures. Use a single contiguous label for a whole-value tween such as `countup()`.
- For custom plugins, use the regular `TorphPlugin` hooks. The root is a temporary, inert overlay for one ID. The change strings separate components with newlines. The style comes from the first destination. Positions are measured in viewport pixels. Hook state, CSS and teardown belong to that flight. Return animations or a promise for delayed work and observe `ctx.signal` for cancellation. Looping animations with infinite duration are cancelled when finite work ends. A returned promise must settle to complete the transition.
- Segmentation must map to measurable text. A segment that cuts a joined glyph, wraps or spans components falls back to the measured units. The host app owns layout and the text at rest, including any space for departing labels. Resting boxes and layout changes such as `linger` stay with in-place morphs.
- Plugins that replace the text inside a box may restart their internal effect on reversal. Shared Text captures visible positions, not a plugin's private timeline. Prefer text-only labels with matching typefaces for path effects.
- After building, run `node scripts/shared-plugins.mjs` with Playwright Chromium and WebKit installed. The test discovers the plugin entry points in the build. Optional `WEAVE_PATH` and `FLOCK_PATH` point to external ESM builds of those plugins.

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
