import { expect, it } from "vitest";
import { detour } from "./avoid";
import { detectCollisions } from "./geometry";

const block = { x: 45, y: 40, width: 10, height: 20 };
const bounds = { x: 0, y: 0, width: 100, height: 100 };
const across = (x: number, to: number) => ({
  width: 10,
  height: 10,
  points: [
    { x, y: 45 },
    { x: to, y: 45 },
  ],
});
const pair = [across(0, 90), across(90, 0)];

it.each([8, 16, 24])(
  "verifies the entire route around obstacles at %i steps",
  (steps) => {
    const obstacles = [block, { ...block, x: 62 }];
    const routes = detour(pair, obstacles, bounds, 8, steps)!;
    expect(detectCollisions(routes, obstacles)).toEqual({
      letters: 0,
      objects: 0,
    });
    routes.forEach(({ points }, i) => {
      expect(points[0]).toEqual(pair[i]!.points[0]);
      expect(points.at(-1)).toEqual(pair[i]!.points[1]);
    });
  },
);
it("tries the opposite lane if the first is out of bounds", () => {
  const [route] = detour(
    [pair[0]!],
    [block],
    { ...bounds, y: 35, height: 65 },
    8,
    16,
  )!;
  expect(route!.points[8]!.y).toBeGreaterThan(60);
});
it("routes vertically while keeping a stationary glyph in place", () => {
  const vertical = [across(0, 90), across(90, 0), across(45, 45)].map((r) => ({
    ...r,
    points: r.points.map(({ x, y }) => ({ x: y, y: x })),
  }));
  const routes = detour(vertical, [], bounds, 8, 16)!;
  expect(detectCollisions(routes).letters).toBe(0);
  expect(routes[2]!.points.every((p) => p.x === 45 && p.y === 45)).toBe(true);
});
it("declines an unsafe or oversized plan", () => {
  expect(
    detour(pair, [block], { ...bounds, y: 30, height: 40 }, 8, 16),
  ).toBeUndefined();
  expect(detour(pair, [{ ...block, x: 0 }], bounds, 8, 16)).toBeUndefined();
  expect(detour(Array(129).fill(pair[0]), [], bounds, 8, 16)).toBeUndefined();
});
