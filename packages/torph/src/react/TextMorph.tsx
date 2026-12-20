"use client";

import React from "react";
import { DEFAULT_AS, DEFAULT_TEXT_MORPH_OPTIONS } from "../lib/text-morph";
import { MorphController } from "../lib/text-morph/controller";
import type { TextMorphOptions } from "../lib/text-morph/types";

export type TextMorphProps = Omit<TextMorphOptions, "element"> & {
  children: React.ReactNode;
  /** Caret position for a single-number value: place matching becomes caret matching. */
  cursorIndex?: number;
  className?: string;
  style?: React.CSSProperties;
  as?: React.ElementType;
};

/** A lone number stays a number, so `locale` and `decimals` can format it. */
function childrenToValue(node: React.ReactNode): string | number {
  if (typeof node === "number") return node;
  return childrenToString(node);
}

function childrenToString(node: React.ReactNode): string {
  if (typeof node === "string") return node;
  if (typeof node === "number") return String(node);
  if (!node || typeof node === "boolean") return "";
  if (Array.isArray(node)) return node.map(childrenToString).join("");
  if (React.isValidElement(node)) {
    throw new Error(
      "TextMorph only accepts text content. Found a React element — use strings, numbers, or expressions instead.",
    );
  }
  throw new Error(
    `TextMorph received an unsupported child of type "${typeof node}".`,
  );
}

function escapeHTML(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export const TextMorph = ({
  children,
  cursorIndex,
  className,
  style,
  as = DEFAULT_AS,
  ...props
}: TextMorphProps) => {
  const { ref, update } = useTextMorph(props);
  const value = childrenToValue(children);
  const cursorRef = React.useRef(cursorIndex);
  cursorRef.current = cursorIndex;
  const [initialHTML] = React.useState(() => ({
    __html: escapeHTML(String(value)).replace(/\n/g, "<br>"),
  }));

  React.useEffect(() => {
    update(value, cursorRef.current);
  }, [value, update]);

  const Component = as;

  return (
    <Component
      ref={ref}
      className={className}
      style={style}
      dangerouslySetInnerHTML={initialHTML}
    />
  );
};

export function useTextMorph(props: Omit<TextMorphOptions, "element">) {
  const ref = React.useRef<HTMLElement | null>(null);
  const [controller] = React.useState(() => new MorphController());

  const configKey = MorphController.serializeConfig(props);

  // Callbacks are kept out of the config key so changing one does not reconfigure
  // the morph, and read through a ref so they don't freeze on the state they saw at mount.
  const handlers = React.useRef(props);
  handlers.current = props;

  const options = () => ({
    suspendOffscreen: DEFAULT_TEXT_MORPH_OPTIONS.suspendOffscreen,
    ...handlers.current,
    onAnimationStart: () => handlers.current.onAnimationStart?.(),
    onAnimationComplete: () => handlers.current.onAnimationComplete?.(),
    onAnimationCancel: () => handlers.current.onAnimationCancel?.(),
  });

  React.useEffect(() => {
    if (ref.current) controller.attach(ref.current, options());

    return () => {
      controller.destroy();
    };
    // Attached once; an option change goes through `configure` below.
  }, [controller]);

  React.useEffect(() => {
    controller.configure(options());
    // Keyed on the serialized config; `props` identity would reconfigure every render.
  }, [controller, configKey]);

  const update = React.useCallback(
    (value: string | number, cursorIndex?: number) => {
      controller.update(value, cursorIndex);
    },
    [controller],
  );

  return { ref, update };
}
