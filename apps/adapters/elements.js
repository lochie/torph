import { h, render as preact } from "preact";
import { html, render as lit } from "lit";
import { defineTextMorph } from "torph/element";
import { blur } from "torph/plugins/blur";

const early = document.querySelector("#early");
early.value = 1234;
early.options = { decimals: 2 };
early.plugins = [blur()];
defineTextMorph();

const plugins = [blur()];
function show(value) {
  preact(
    h("torph-text", { value, plugins }),
    document.querySelector("#preact"),
  );
  lit(
    html`<torph-text .value=${value} .plugins=${plugins}></torph-text>`,
    document.querySelector("#lit"),
  );
}
show("Follow");
document.querySelector("#update").onclick = () => show("Following");
