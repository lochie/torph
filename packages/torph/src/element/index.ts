import { MorphController } from "../lib/text-morph";
import type { TextMorphOptions } from "../lib/text-morph/types";

type Options = Omit<
  TextMorphOptions,
  "element" | "onAnimationStart" | "onAnimationComplete" | "onAnimationCancel"
>;

export interface TorphTextElement extends HTMLElement {
  value: string | number;
  plugins: Options["plugins"];
  options: Options;
}

declare global {
  interface HTMLElementTagNameMap {
    "torph-text": TorphTextElement;
  }
}

function numeric(raw: string | null) {
  if (!raw?.trim()) return;
  const n = Number(raw);
  return Number.isFinite(n) && n >= 0 ? n : undefined;
}

export function defineTextMorph() {
  if (typeof customElements === "undefined" || customElements.get("torph-text"))
    return;

  class TorphText extends HTMLElement implements TorphTextElement {
    static observedAttributes = [
      "value",
      "duration",
      "locale",
      "decimals",
      "disabled",
    ];
    #controller?: MorphController;
    #current?: string | number;
    #config: Options = {};

    get value() {
      return (
        this.#current ?? this.getAttribute("value") ?? this.textContent ?? ""
      );
    }
    set value(value: string | number) {
      if (Object.is(this.#current, value)) return;
      this.#current = value ?? "";
      this.#controller?.update(this.#current);
    }

    get plugins() {
      return this.#config.plugins;
    }
    set plugins(plugins: Options["plugins"]) {
      if (this.#config.plugins !== plugins)
        this.options = { ...this.#config, plugins };
    }

    get options() {
      return this.#config;
    }
    set options(options: Options) {
      const previous = this.#config;
      this.#config = options ?? {};
      if (!this.#controller) return;
      // configure merges partial updates. Keys missing from a replacement must reset.
      const next = this.#settings();
      for (const key of Object.keys(previous) as (keyof Options)[]) {
        if (!(key in next)) next[key] = undefined;
      }
      this.#controller.configure(next);
    }

    #settings(): Options {
      const decimals = numeric(this.getAttribute("decimals"));
      return {
        duration: numeric(this.getAttribute("duration")),
        decimals:
          decimals !== undefined &&
          Number.isInteger(decimals) &&
          decimals <= 100
            ? decimals
            : undefined,
        locale: this.getAttribute("locale") || undefined,
        disabled: this.hasAttribute("disabled"),
        ...this.#config,
      };
    }

    connectedCallback() {
      if (this.#controller) return;
      // Frameworks can assign properties before the element definition loads.
      for (const key of ["value", "options", "plugins"] as const) {
        if (!Object.hasOwn(this, key)) continue;
        const value = this[key];
        Reflect.deleteProperty(this, key);
        Reflect.set(this, key, value);
      }
      this.#current = this.value;
      if (this.#current === "") this.textContent = "";
      const emit = (name: string) => () =>
        this.dispatchEvent(
          new CustomEvent("torph-" + name, { bubbles: true, composed: true }),
        );
      this.#controller = new MorphController();
      this.#controller.attach(this, {
        ...this.#settings(),
        onAnimationStart: emit("start"),
        onAnimationCancel: emit("cancel"),
        onAnimationComplete: emit("complete"),
      });
      this.#controller.update(this.#current);
    }

    attributeChangedCallback(
      name: string,
      before: string | null,
      after: string | null,
    ) {
      if (name === "value") {
        if (!Object.hasOwn(this, name)) this.value = after ?? "";
      } else if (before !== after)
        this.#controller?.configure(this.#settings());
    }

    disconnectedCallback() {
      this.#controller?.destroy();
      this.#controller = undefined;
      this.textContent = String(this.value);
    }
  }

  customElements.define("torph-text", TorphText);
}
