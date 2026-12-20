import { TextMorph } from "./index";
import type { TextMorphOptions } from "./types";

type Options = Omit<TextMorphOptions, "element">;

// A plugin is functions, so it's known by its name and its own key.
const pluginsKey = (plugins: Options["plugins"]) =>
  plugins?.map((p) => `${p.name}\u0000${p.key ?? ""}`);

export class MorphController {
  private instance: TextMorph | null = null;
  private lastText: string | number = "";
  private lastCursorIndex?: number;
  private element: HTMLElement | null = null;
  private options: Options = {};

  attach(element: HTMLElement, options: Options) {
    this.element = element;
    this.options = options;
    this.instance?.destroy();
    // A plugin change can cancel a queued clear before it reaches the old instance.
    if (this.instance && this.lastText === "") element.textContent = "";
    this.instance = new TextMorph({ element, ...options });

    if (this.lastText !== "") {
      this.instance.update(this.lastText, this.lastCursorIndex);
    }
  }

  update(text: string | number, cursorIndex?: number) {
    this.lastText = text;
    this.lastCursorIndex = cursorIndex;
    // Queued, so every instance a render updates shares one layout pass.
    this.instance?.queue(text, cursorIndex);
  }

  configure(options: Options) {
    const merged = { ...this.options, ...options };
    // A plugin is set up with the instance, so a new list builds a new one.
    if (
      this.element &&
      merged.plugins !== this.options.plugins &&
      JSON.stringify(pluginsKey(merged.plugins)) !==
        JSON.stringify(pluginsKey(this.options.plugins))
    )
      return this.attach(this.element, merged);
    this.options = merged;
    this.instance?.configure(options);
    // A new `locale` or `decimals` formats the same number differently.
    if (this.lastText !== "") {
      this.instance?.queue(this.lastText, this.lastCursorIndex);
    }
  }

  destroy() {
    this.instance?.destroy();
    this.instance = null;
    this.element = null;
  }

  static serializeConfig(options: Options): string {
    return JSON.stringify({
      ease: options.ease,
      duration: options.duration,
      locale: options.locale,
      decimals: options.decimals,
      debug: options.debug,
      willChange: options.willChange,
      disabled: options.disabled,
      respectReducedMotion: options.respectReducedMotion,
      plugins: pluginsKey(options.plugins),
    });
  }
}
