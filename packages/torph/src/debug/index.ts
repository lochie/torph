import { check } from "./check";
import { guarded } from "./guard";
import { DEBUG_CHECK, DEBUG_GUARD } from "../lib/utils/constants";

/** Warns, on instances with `debug` on, when a plugin hook reads layout or a plugin list hides one of its own. */
export function enableDebug() {
  (globalThis as Record<symbol, unknown>)[DEBUG_GUARD] = guarded;
  (globalThis as Record<symbol, unknown>)[DEBUG_CHECK] = check;
}
