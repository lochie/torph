import type { BaseMorphOptions } from "../utils/types";
import type { AnyPlugin } from "./plugin";

export interface TextMorphOptions extends BaseMorphOptions {
  debug?: boolean;
  /** Keeps the text on the GPU at rest too, so it doesn't sharpen the moment a morph ends. Off by default: zoomed or scaled, it can draw small text a touch off. */
  willChange?: boolean;
  /** Render updates at rest while the element is outside the viewport. Off by default. */
  suspendOffscreen?: boolean;
  /** Fraction digits for a numeric value. Ignored for strings. */
  decimals?: number;
  onAnimationCancel?: () => void;
  /** In order, earlier ones first; set, it replaces `[classic()]`, and `[]` is the engine alone. */
  plugins?: readonly AnyPlugin[];
}
