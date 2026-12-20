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

### Equation

```js
import { TextMorph } from "torph";
import { equation } from "torph/plugins/equation";

const morph = new TextMorph({
  element: document.getElementById("formula"),
  plugins: [equation({ variant: "balance" })],
});
morph.update("2x = 6");
// On the next step, call morph.update("x = 6/2").
```

Supply one line per update. Your app computes each step. The plugin tracks symbols across the equals sign and stacks fractions like `6/2` and `(x² − 9)/(x − 3)`. Parentheses keep a factor together as it moves. Use `lim(h→0)` to put the condition below the limit. Choose `glide` (default), `arc`, `balance` or `simplify`. With reduced motion enabled, Torph displays the original text directly, including the slash.

### Equation playback

Use `createEquation` in a browser for a sequence of plain text or LaTeX formulas. Choose `format: "text"` (default) for steps like `["2x = 6", "x = 6/2", "x = 3"]`. Choose `format: "latex"` for nested expressions. Each formula is a separate step, so readers can pause on a cancellation before the terms disappear.

```js
import { createEquation } from "torph/equation";

const solution = createEquation({
  element: document.getElementById("formula"),
  format: "latex",
  variant: "arc",
  steps: [
    String.raw`\frac{3x}{3}=2`,
    String.raw`\frac{\cancel{3}x}{\cancel{3}}=2`,
    "x=2",
  ],
});
solution.play();
```

Both formats support `glide`, `arc`, `balance` and `simplify` for moving terms. Text uses TextMorph and accepts the optional `pen` setting. LaTeX positions symbols in the browser's math layout. Text plugins cannot control those nodes. Apps that only need LaTeX can import `createDerivation` from `torph/plugins/equation/latex` directly and omit `format`.

Use `next()`, `back()` or `go(index)` to move manually. Indexes start at zero. `play(1200)` advances immediately and holds each step for 1200 ms after the transition. `pause()` stops automatic advances. Call `destroy()` on unmount.

The browser typesets a limited LaTeX subset as MathML. Use braced arguments for `\frac`, `\sqrt`, `^` and `_`. Supported commands include `\int`, `\sum`, `\lim`, `\cancel`, `\bcancel` and `\xcancel`. Use `matrix`, `bmatrix`, `pmatrix` or `vmatrix` environments for rectangular arrays. Use the same `\key{label}{x}` in consecutive steps to match a repeated symbol explicitly. Unknown commands throw. Each step allows 2,048 characters and up to 32 levels of nesting. Supply and verify the mathematics in your app.

The defaults use Torph's 400 ms easing. Reduced motion keeps typesetting and cancellation lines while skipping movement. Customize the lines with `--torph-cancel` and `--torph-stroke`. Set `--torph-math` to choose a math font.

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
