let waiting = new Set<FrameRequestCallback>();
let running = new Set<FrameRequestCallback>();
let frame: number | undefined;
let fallback: ReturnType<typeof setTimeout> | undefined;
let dispatching = false;

function request() {
  if (
    typeof requestAnimationFrame === "function" &&
    typeof cancelAnimationFrame === "function"
  )
    frame = requestAnimationFrame(dispatch);
  else fallback = setTimeout(() => dispatch(performance.now()), 16);
}

function release() {
  if (typeof document !== "undefined")
    document.removeEventListener("visibilitychange", hidden);
}

function cancel() {
  if (frame !== undefined) cancelAnimationFrame(frame);
  if (fallback !== undefined) clearTimeout(fallback);
  frame = fallback = undefined;
}

function hidden() {
  if (document.visibilityState === "hidden" && !dispatching) {
    cancel();
    dispatch(performance.now());
  }
}

function dispatch(time: number) {
  frame = fallback = undefined;
  dispatching = true;
  // Keep the visibility listener for the entire burst, and request only after every job has run.
  [running, waiting] = [waiting, running];
  for (const fn of running) {
    try {
      fn(time);
    } catch (error) {
      queueMicrotask(() => {
        throw error;
      });
    }
  }
  running.clear();
  dispatching = false;
  if (waiting.size) request();
  else release();
}

/** One call per callback identity on the next shared frame. */
export function scheduleFrame(fn: FrameRequestCallback) {
  const idle = !dispatching && !waiting.size;
  waiting.add(fn);
  if (!idle) return;
  if (typeof document !== "undefined")
    document.addEventListener("visibilitychange", hidden);
  request();
}

export function cancelFrame(fn: FrameRequestCallback) {
  if (dispatching) running.delete(fn);
  if (waiting.delete(fn) && !waiting.size && !dispatching) {
    cancel();
    release();
  }
}
