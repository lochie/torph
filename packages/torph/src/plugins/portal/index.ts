import { original, type OpeningOptions } from "./opening";
import { through, wrap, fold } from "./modes";

export { through, wrap, fold };

export type PortalOptions =
  | OpeningOptions
  | { mode: "through" | "wrap" | "fold" };

/** Omit mode for the original pair of coloured openings. */
export function portal(options: PortalOptions = {}) {
  if (!("mode" in options)) return original(options);
  return options.mode === "through"
    ? through()
    : options.mode === "wrap"
      ? wrap()
      : fold();
}
