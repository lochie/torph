import type { ComponentType } from "react";

export type Example = {
  id: string;
  title: string;
  /** The plugins it shows, by name. */
  plugins: string[];
  /** Loop length. */
  beats: number;
  Demo: ComponentType;
};
