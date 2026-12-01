import type { ComponentType } from "react";

export type Example = {
  id: string;
  title: string;
  /** The plugins it shows, by name. */
  plugins: string[];
  /** The tile behind it. */
  bg: string;
  /** Loop length. */
  beats: number;
  Demo: ComponentType;
  /** What the copy button copies: the torph part, without the styling. */
  code: string;
};
