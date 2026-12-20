# Torph adapters

Both entry points use the same Torph controller. The core entry stays independent of Angular and the browser registry. Import only the adapters you use.

## Custom element

```html
<torph-text id="status" value="Follow">Follow</torph-text>
```

```ts
import { defineTextMorph } from "torph/element";
import { blur } from "torph/plugins/blur";

defineTextMorph();
const label = document.querySelector("torph-text")!;
label.plugins = [blur()];
label.value = "Following";
```

Register from a client module after the HTML is parsed. The function is safe to import on a server and skips an already registered name. Put the initial text between the tags for server output. A framework should leave those children alone after registration. Use the value attribute or property for later changes. The most recent write wins. A property assignment preserves a number while an attribute supplies a string.

```ts
label.options = { locale: "en", decimals: 2, plugins: [blur()] };
label.value = 1234.5;
```

HTML attributes include `value`, `duration`, `locale`, `decimals` and `disabled`. Remove a boolean attribute to turn it off. Supply springs, plugin arrays and other Torph settings through a new `options` object. Options override attributes. Replacing the object resets omitted options. Assign `plugins` directly to replace only the list. Listen for bubbling `torph-start`, `torph-cancel` and `torph-complete` events. The element renders in light DOM. Torph's document stylesheet does not cross an enclosing shadow boundary.

### Solid, Preact and Lit

See [Solid with JSX types](solid.tsx) and [Preact and Lit](elements.js). In Solid, pass plugin objects as properties with `prop:plugins`. In Preact, register the element before rendering. In Lit, use `.plugins` and `.value` bindings in light DOM. Leave complex values out of the server HTML.

### Astro

```astro
---
const text = "Follow";
---
<torph-text value={text}>{text}</torph-text>
<script>
  import { defineTextMorph } from "torph/element";
  defineTextMorph();
</script>
```

### Alpine

```html
<div x-data="{ followed: false }">
  <torph-text x-bind:value="followed ? 'Following' : 'Follow'">Follow</torph-text>
  <button x-on:click="followed = !followed">Toggle</button>
</div>
```

Call `defineTextMorph()` in the page's client module. The workspace integration checks cover Angular, Solid, Preact and Lit.

## Angular

Import the standalone `TorphTextDirective` from `torph/angular` in the component's imports. See [the complete example](angular.ts).

```html
<h1 [torphText]="price()" [plugins]="plugins()" [decimals]="2"></h1>
```

Use a dedicated empty host. Angular applies the same locale and decimal settings on the server and in the browser. After the first browser render, Torph owns the text. Bind `duration`, `ease`, `locale`, `decimals`, `cursorIndex`, `respectReducedMotion`, `torphDisabled`, `debug` or `willChange` as needed. Outputs are `torphStart`, `torphCancel` and `torphComplete`. Angular destroys the controller on teardown. Angular is an optional peer. The package build uses the Angular compiler in partial compilation mode. Use the Angular CLI or a build with the Angular linker. Rebuild the package after directive edits.

## Run the integration checks

From the workspace root, use Node 24 and the pinned pnpm version.

```sh
pnpm install --frozen-lockfile
pnpm build
pnpm exec playwright install chromium webkit
pnpm test:adapters
```

The example imports the current workspace build. The check compiles the Angular template and Solid JSX, renders the Angular app on the server, links the browser bundle and exercises Chromium and WebKit without a listening server. The size check measures each adapter after minification and Angular linking, excluding external imports.
