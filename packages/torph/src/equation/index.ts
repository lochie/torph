import { TextMorph } from "../lib/text-morph";
import { equation, type EquationOptions } from "../plugins/equation";
import { createDerivation } from "../plugins/equation/latex";
import { playback, type DerivationOptions } from "../plugins/equation/steps";

export type CreateEquationOptions = DerivationOptions &
  (
    | ({ format?: "text" } & Pick<EquationOptions, "pen">)
    | { format: "latex"; pen?: never }
  );

/** Play supplied equation steps using plain text or native MathML. */
export function createEquation(options: CreateEquationOptions) {
  if (options.format === "latex") return createDerivation(options);
  const { element, ease, variant, pen, duration } = options;
  const steps = options.steps.slice();
  return playback(options, () => {
    const host = element.ownerDocument.createElement("span");
    element.replaceChildren(host);
    const morph = new TextMorph({
      element: host,
      ease,
      duration,
      plugins: [equation({ variant, pen })],
    });
    let lastDuration = duration;
    return {
      draw(index, _previous, duration) {
        if (duration !== lastDuration) {
          morph.configure({ duration });
          lastDuration = duration;
        }
        morph.update(steps[index]!);
      },
      destroy() {
        morph.destroy();
        host.remove();
      },
    };
  });
}
