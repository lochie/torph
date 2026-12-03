# torph

## 0.2.0

### Minor Changes

- 53d9204: Plugins.

  #### Breaking

  - `numbers` and `scale` props are removed. Numbers are part of `classic()`, torph's default set: `plugins={[groups(), fade()]}` for none. Text no longer scales by default; `plugins={[classic(), scale()]}` brings it back.
  - `plugins` replaces torph's default set rather than adding to it. torph's own plugins build on that set, so `plugins={[blur()]}` keeps the rest of torph's look.

  #### New

  - `plugins` on `TextMorph` and the React, Vue and Svelte components, to change how text is cut up and how it moves.
  - `classic()`, torph's own look as one plugin, to spread into yours. Its parts, `numbers()`, `groups()` and `fade()`, each work alone, and `scale()` adds a slight grow. `plugins={[]}` is the engine on its own.
  - `torph/plugins/blur`, `words`, `scramble`, `flap`, `typewriter`, `tokens`, `odometer`, `wave`, `caseless`, `squash`, `redline`, `countup`, `rows`, `trend`, `reveal`, `slot`, `dissolve`, `ripple`, `smoke`, `glitch`, `neon`, `shatter`, `stamp`, `roll`, `lookalike`, `mask` and `inflate`.
  - `willChange`, which keeps text on the GPU at rest so it doesn't sharpen as a morph ends.
  - `torph/debug`, which warns when a plugin reads layout mid-morph, never runs, or leaves figures without `classic()`.

### Patch Changes

- d6b328b: Letters keep the font's kerning and ligatures.

  #### Fixed

  - Letters animated one by one keep the spacing the font sets between pairs, so text like "AV" or "T." no longer looks loosely spaced next to static text.
  - Ligatures and contextual alternates, like `fi` or a font's `->` arrow, form while text animates letter by letter.
  - Text no longer shifts slightly as a morph settles after a comma or other kerned punctuation.

- 5478bc4: Right-to-left text and memory.

  #### Fixed

  - Text whose direction differs from the page's, like an English label on a Hebrew page, no longer draws its letters in reverse.
  - Arabic and other joining scripts keep their letters joined while animating.
  - An instance whose element is removed without `destroy()` no longer stays in memory.

- 5a395e2: Options change in place.

  #### Breaking

  - `MorphController.needsRecreate()` is removed. Pass new options to `configure()` instead.

  #### New

  - `configure()` on `TextMorph` and `MorphController`.

  #### Improved

  - Changing an option on a mounted `TextMorph` no longer cancels the running morph or rebuilds the text.

- 41f77af: Faster updates to long text.

  #### Improved

  - Editing long text is far faster, and typing into it no longer stalls between keystrokes.

- 7c3f220: Morph callbacks and exits settle cleanly.

  #### Fixed

  - `onAnimationComplete` fires once the text has fully settled, and exactly one of it and `onAnimationCancel` runs per morph.
  - Exiting text no longer shifts by a fraction of a pixel as it starts to leave.
  - Text changed in a background tab morphs again on the first change after you return, rather than after one more.

- 862ffcb: Text at rest is plain text.

  #### Improved

  - Text at rest is drawn as plain text, so kerning, ligatures, joining scripts and font changes are exactly the browser's.
  - Text at rest can be selected and copied.
  - Long text and pages full of instances morph without stalling.

  #### Fixed

  - Letters no longer jump when a morph interrupts another part-way through a word.
  - Text inside a scaled or rotated parent no longer jumps when a morph starts.
  - A background tab no longer piles up animations that stall the page on return.
  - Contextual alternates, like a colon raised between digits, hold their shape while text animates.
  - Devanagari, Thai and other scripts whose letters shape each other stay shaped while animating.

- f9bb741: Words keep their letters when punctuation changes.

  #### Fixed

  - A word gaining or losing punctuation, like "Hello," → "Hello", no longer scrambles its letters as the morph starts.

- 53d9204: Fixes stray letters during rapid morphs.

  #### Fixed

  - Switching text quickly no longer leaves stray letters behind while it animates.

- 53d9204: Cleaner masked edges, and `text-align` from a class is respected.

  #### Fixed

  - A `text-align` given through `className` no longer shows for a frame and then reverts.
  - Text sliding out of a mask no longer leaves a hard one-pixel line at its edge.

## 0.1.4

### Patch Changes

- aee41df: Faster first morph on a page.

  #### Improved

  - The first `TextMorph` on a page no longer pays the browser's text-segmentation startup cost during an interaction.

- 1cab464: Fixes for reported issues.

  #### Fixed

  - Spring easing no longer crashes browsers without CSS `linear()` support, such as older Android WebViews.
  - Numbers formatted with a no-break space before their symbol, as most non-English locales do, roll instead of fading.
  - Settled digits are no longer clipped or faded with a tight `line-height`.

- b1c26f3: Smoother interruptions and line-height changes.

  #### Fixed

  - A word interrupted while animating in now leaves from where it had got to, instead of popping to full opacity and size first.
  - Digits stay unclipped when the line-height or font size changes between updates.

  #### Improved

  - Smaller bundle.

- b1e2a93: Improve rendering and update performance.

  #### Improved

  - Faster initial rendering and frequent text updates, especially with many components.
  - Reduced memory allocation when matching long text sequences.

## 0.1.3

### Patch Changes

- 9acfa1f: Fixes text leaving a morph landing in the wrong place inside a rotated or scaled element.

  #### Fixed

  - Departing characters were misplaced, and digits escaped the band they slide behind, when the morph sat inside a rotated or scaled element.

## 0.1.2

### Patch Changes

- 743ca6b: Keep caret matching honest in a field that groups its digits.

  #### Fixed

  - Typing in a number field that inserts thousand separators no longer scrambles the digits — a comma appearing beside the caret used to make neighbouring digits morph into each other.

- 743ca6b: Keep the box with a value that changes faster than the morph settles.

  #### Fixed

  - Text updated rapidly no longer sits in a box sized to an earlier value until the updates slow down.
  - A prop passed as `undefined` now falls back to its default instead of throwing.

- 743ca6b: Correct sizing for a value inside a rotated or scaled element.

  #### Fixed

  - A value inside a rotated or scaled element no longer grows with every morph.

## 0.1.1

### Patch Changes

- cde5096: Numbers morph by place value, and a morph is readable to screen readers.

  #### New

  - Number morphing, matched digit by digit. On by default — `numbers={false}` to opt out.
  - `update()` and the components accept a `number`, with `locale` and `decimals` options.
  - `cursorIndex`, for editable fields.
  - `segmentNumber`, `isNumericWord` and `decimalSeparator` exports.

  #### Improved

  - Digits keep their column, so `99 → 199` grows a digit on the left.
  - Currency symbols, percent signs and units stay put.
  - `COVID-19` and dates still morph as text.

  #### Fixed

  - Screen readers read the value, not its mid-morph fragments. Add `aria-live` to announce changes.
  - React's `onAnimationStart` and `onAnimationComplete` no longer go stale.

- 7b4e5e0: A word no longer character-morphs across a word that is staying put.

  #### Fixed

  - `Copy Address` → `Address Copied` no longer drags `Cop` past the `Address` between them.

## 0.1.0

### Minor Changes

- c86b1e0: Word- and character-level diffing, multi-line text, and a rewritten container animation

  #### New

  - Multi-line text.
  - Words that survive a change travel to their new position instead of crossfading.
  - `onAnimationCancel`, so a superseded morph can still be awaited.
  - `segmentText` and `diffSegments` exports.

  #### Fixed

  - Markup in a value could execute scripts in React.
  - The container no longer gets stuck at the wrong size.

## 0.0.10

### Patch Changes

- 4462d5e: Fix the container getting stuck collapsed after text is cleared and retyped (#43).
- 4462d5e: Smoother enter animation timings.
- 4462d5e: Sharper positioning at small text sizes.
- 4462d5e: Fix missing `TextMorph` types in Svelte.
- b063c2e: Fix Vue `TextMorph` rendering empty until the `text` prop changes.

## 0.0.9

### Patch Changes

- Fix Svelte SSR, and shrink the framework bundles.

## 0.0.8

### Patch Changes

- 08b3274: Fix the Vue build failing to resolve the `torph` package entry.

## 0.0.7

### Patch Changes

- 83b06a8: Spring easing — new `spring()` helper, and `ease` accepts a `SpringParams` object.
- eb7bce0: Smaller package, 64.9 kB → 11.8 kB, with fixed Vue and Svelte types.
- 83b06a8: Fix animation spam when text changes rapidly.
- f6cb510: Animations redirect smoothly when text changes mid-animation instead of snapping.

## 0.0.6

### Patch Changes

- 7fe6190: Svelte 5 support.
- bcc7d14: `scale` prop on the Vue and Svelte components.
- 48754a5: No longer require string literals for morph targets.
- 48754a5: Fix text overlap during morphing.
- 48754a5: Fix SSR cleanup, tree-shaking and the types export.

## 0.0.5

### Patch Changes

- Better animation.

## 0.0.4

### Patch Changes

- Fix a missing type export.

## 0.0.3

### Patch Changes

- Fix FOUC under SSR.

## 0.0.2

### Patch Changes

- Remove dependencies.

## 0.0.1

- First release.
