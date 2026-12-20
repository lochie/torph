export {
  DEFAULT_AS,
  DEFAULT_TEXT_MORPH_OPTIONS,
  MorphController,
  TextMorph,
} from "./lib/text-morph";
export type { TextMorphOptions } from "./lib/text-morph/types";
export {
  classic,
  fade,
  groups,
  numbers,
  scale,
} from "./lib/text-morph/plugins";
export type {
  TorphPlugin,
  ClaimContext,
  SegmentContext,
  MotionContext,
  RunContext,
  Hooks,
  HookSet,
  KindSpec,
  RunHooks,
  Motion,
} from "./lib/text-morph/plugin";
export type { SpringParams } from "./lib/utils/spring";
export { segmentText } from "./lib/text-morph/utils/segment";
export type { Segment } from "./lib/text-morph/utils/segment";
export { diffSegments } from "./lib/text-morph/utils/diff";
export type { DiffOptions, DiffResult } from "./lib/text-morph/utils/diff";

export {
  decimalSeparator,
  isNumericWord,
  segmentNumber,
} from "./lib/text-morph/utils/number";
export type { NumberSegment } from "./lib/text-morph/utils/number";
export type { EquationOptions } from "./plugins/equation";
export type { DerivationOptions } from "./plugins/equation/latex";
export type { CreateEquationOptions } from "./equation";
