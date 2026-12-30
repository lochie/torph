// @vitest-environment happy-dom
import { expect, it, vi } from "vitest";
import { avoid, type AvoidOptions } from "./index";

function run(options: AvoidOptions) {
  const root = document.createElement("span");
  const block = document.createElement("button");
  const measure = vi
    .spyOn(block, "getBoundingClientRect")
    .mockReturnValue(new DOMRect(25, 0, 10, 10));
  const onReport = vi.fn();
  const plugin = avoid({ ...options, obstacles: [block], onReport });
  const state = plugin.read!(root, getComputedStyle(root), {
    from: "AB",
    to: "BA",
  });
  const paths = [0, 50, 100].map((x, i) => {
    const box = document.createElement("span");
    box.textContent = "ABC"[i]!;
    return {
      box,
      kind: "text",
      width: 10,
      from: { x, y: 0 },
      to: { x: i === 2 ? x : 50 - x, y: 0 },
    };
  });
  const include = vi.fn();
  plugin.plan!(paths, {
    state,
    line: { height: 10, clear: 12 },
    ease: "linear",
    include,
  });
  expect(measure).toHaveBeenCalledOnce();
  expect(state.frames.has(paths[2]!.box)).toBe(false);
  return {
    frames: state.frames.get(paths[0]!.box)!,
    report: onReport.mock.calls[0]![0],
  };
}
it("avoids by default without debug styles", () => {
  const { frames, report } = run({});
  expect(report).toEqual({
    initial: { letters: 1, objects: 2 },
    mode: "detour",
    letters: 0,
    objects: 0,
  });
  expect(frames[0]).not.toHaveProperty("outline");
});
it("can show direct conflicts without rerouting", () => {
  const { frames, report } = run({ mode: "detect", debug: true });
  expect(report).toMatchObject({ mode: "direct", letters: 1, objects: 2 });
  expect(frames).toHaveLength(2);
  expect(frames[0]!.outline).toBeTruthy();
});
it("can highlight avoided collisions without changing the route", () => {
  const { frames } = run({ debug: true });
  expect(frames.every((frame) => frame.outline)).toBe(true);
  expect(frames.map((f) => f.transform)).toEqual(
    run({}).frames.map((f) => f.transform),
  );
});
