---
"torph": minor
---

Plugins.

#### Breaking

- `numbers` and `scale` props are removed. Numbers are part of `classic()`, torph's default set: `plugins={[groups(), fade()]}` for none. Text no longer scales by default; `plugins={[classic(), scale()]}` brings it back.
- `plugins` replaces torph's default set rather than adding to it. torph's own plugins build on that set, so `plugins={[blur()]}` keeps the rest of torph's look.

#### New

- `plugins` on `TextMorph` and the React, Vue and Svelte components, to change how text is cut up and how it moves.
- `classic()`, torph's own look as one plugin, to spread into yours. Its parts, `numbers()`, `groups()` and `fade()`, each work alone, and `scale()` adds a slight grow. `plugins={[]}` is the engine on its own.
- `torph/plugins/blur`, `words`, `scramble`, `flap`, `typewriter`, `tokens`, `odometer`, `wave`, `caseless`, `stack`, `squash`, `redline`, `countup`, `rows`, `trend`, `reveal`, `slot`, `dissolve`, `ripple`, `smoke`, `glitch`, `neon`, `shatter`, `stamp`, `roll`, `lookalike`, `mask`, `fadeUp`, `cascade`, `ticker`, `fadeThrough` and `sharedAxis`.
- `willChange`, which keeps text on the GPU at rest so it doesn't sharpen as a morph ends.
- `torph/debug`, which warns when a plugin reads layout mid-morph, never runs, or leaves figures without `classic()`.
