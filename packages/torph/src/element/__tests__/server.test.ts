import { expect, it } from "vitest";
import { defineTextMorph } from "../index";

it("can load and register on the server without a DOM", () => {
  expect(defineTextMorph).not.toThrow();
});
