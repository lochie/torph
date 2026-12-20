import {
  afterNextRender,
  type OnDestroy,
  Directive,
  ElementRef,
  inject,
  output,
  type OnChanges,
  type SimpleChanges,
} from "@angular/core";
import {
  DEFAULT_TEXT_MORPH_OPTIONS,
  MorphController,
  type TextMorphOptions,
} from "torph";

type Options = Omit<TextMorphOptions, "element">;

@Directive({
  selector: "[torphText]",
  standalone: true,
  host: { "[textContent]": "initialText" },
  inputs: [
    { name: "torphText", required: true },
    "plugins",
    "duration",
    "ease",
    "locale",
    "decimals",
    "disabled: torphDisabled",
    "respectReducedMotion",
    "willChange",
    "debug",
    "cursorIndex",
  ],
})
export class TorphTextDirective implements OnChanges, OnDestroy {
  declare torphText: string | number;
  declare plugins?: TextMorphOptions["plugins"];
  declare duration?: number;
  declare ease?: TextMorphOptions["ease"];
  declare locale?: TextMorphOptions["locale"];
  declare decimals?: number;
  declare disabled?: boolean;
  declare respectReducedMotion?: boolean;
  declare willChange?: boolean;
  declare debug?: boolean;
  declare cursorIndex?: number;
  readonly torphStart = output<void>();
  readonly torphCancel = output<void>();
  readonly torphComplete = output<void>();

  protected initialText = "";
  #controller?: MorphController;
  readonly #options: Options = {};

  constructor() {
    const host = inject(ElementRef<HTMLElement>).nativeElement;
    afterNextRender(() => {
      const controller = new MorphController();
      this.#controller = controller;
      controller.attach(host, {
        ...this.#options,
        onAnimationStart: () => this.torphStart.emit(),
        onAnimationCancel: () => this.torphCancel.emit(),
        onAnimationComplete: () => this.torphComplete.emit(),
      });
      controller.update(this.torphText, this.cursorIndex);
    });
  }

  ngOnDestroy() {
    this.#controller?.destroy();
  }

  ngOnChanges(changes: SimpleChanges) {
    let configure = false;
    for (const key in changes) {
      if (key === "torphText" || key === "cursorIndex") continue;
      this.#options[key as keyof Options] = changes[key]!.currentValue;
      configure = true;
    }
    const value = this.torphText;
    if (!this.#controller) {
      // Freeze the server fallback once Torph owns the host's children.
      this.initialText = value.toLocaleString(
        this.locale ?? DEFAULT_TEXT_MORPH_OPTIONS.locale,
        {
          minimumFractionDigits: this.decimals,
          maximumFractionDigits: this.decimals,
        },
      );
      return;
    }
    if (configure) this.#controller.configure(this.#options);
    if (changes["torphText"] || changes["cursorIndex"])
      this.#controller.update(value, this.cursorIndex);
  }
}
