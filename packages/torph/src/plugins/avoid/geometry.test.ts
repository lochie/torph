import { describe, expect, it } from "vitest";
import { detectCollisions } from "./geometry";

const path = (x: number, end: number, y = 0) => ({
  width: 1,
  height: 1,
  points: [
    { x, y },
    { x: end, y },
  ],
});
const block = { x: 22, y: 0, width: 1, height: 1 };

describe("swept collisions", () => {
  it("finds fast crossings and static obstacles even between frames", () => {
    expect(detectCollisions([path(0, 1000), path(1000, 0)], [block])).toEqual({
      letters: 1,
      objects: 2,
    });
  });
  it("requires overlap at the same time and ignores edge contact", () => {
    expect(
      detectCollisions([path(0, 20), path(1, 21), path(19, 0, 1)], [block]),
    ).toEqual({ letters: 0, objects: 0 });
  });
  it("counts a pair only once and keeps fixed obstacles out of the pair count", () => {
    const points = [
      { x: 0, y: 0 },
      { x: 30, y: 0 },
      { x: 0, y: 0 },
    ];
    const route = { points, width: 1, height: 1 };
    expect(detectCollisions([route, route], [block, block])).toEqual({
      letters: 1,
      objects: 4,
    });
    expect(detectCollisions([], [block, block])).toEqual({
      letters: 0,
      objects: 0,
    });
  });
  it("rejects malformed or asynchronous paths", () => {
    expect(() => detectCollisions([{ ...path(0, 1), points: [] }])).toThrow(
      RangeError,
    );
    expect(() => detectCollisions([path(0, NaN)])).toThrow(RangeError);
    expect(() =>
      detectCollisions([
        path(0, 1),
        { ...path(1, 2), points: [block, block, block] },
      ]),
    ).toThrow(RangeError);
  });
});

it("marks only involved letters, including a stationary letter", () => {
  const moving = path(0, 12),
    still = path(5, 5),
    clear = path(0, 5, 4);
  const involved = new Set<typeof moving>();
  detectCollisions([moving, still, clear], [block], involved);
  expect([...involved]).toEqual([moving, still]);
});
