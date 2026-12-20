import { createSignal, type JSX } from "solid-js";
import { render } from "solid-js/web";
import { defineTextMorph, type TorphTextElement } from "torph/element";
import { blur } from "torph/plugins/blur";

declare module "solid-js" {
  namespace JSX {
    interface IntrinsicElements {
      "torph-text": JSX.HTMLAttributes<TorphTextElement> & {
        value: string | number;
        "prop:plugins"?: TorphTextElement["plugins"];
      };
    }
  }
}

defineTextMorph();

function App() {
  const [text, setText] = createSignal("Follow");
  return (
    <>
      <torph-text value={text()} prop:plugins={[blur()]} />
      <button onClick={() => setText("Following")}>Next</button>
    </>
  );
}

render(() => <App />, document.querySelector("#solid")!);
