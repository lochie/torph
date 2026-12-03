"use client";

import React from "react";
import { useWebHaptics } from "web-haptics/react";
import { TextMorph } from "torph/react";

import { Button } from "@/components/button";
import { CodeBlock } from "@/components/codeblock";
import * as Logos from "./logos";
import styles from "./styles.module.scss";
import { Box } from "../box";

const LOGOS = {
  React: Logos.ReactLogo,
  TypeScript: Logos.TypeScriptLogo,
  Vue: Logos.VueLogo,
  Svelte: Logos.SvelteLogo,
};

export type Framework = keyof typeof LOGOS;

export type FrameworkTab = {
  name: Framework;
  code: string;
  /** Something only this framework has, under its code: a sentence (`code` in backticks) and its example. */
  more?: { note: string; code: string };
};

const inline = (text: string) =>
  text
    .split("`")
    .map((part, i) => (i % 2 ? <code key={i}>{part}</code> : part));

/** The same thing in each framework, one at a time, the code morphing between them. */
export const FrameworkTabs = ({ tabs }: { tabs: FrameworkTab[] }) => {
  const [at, setAt] = React.useState(0);
  const { trigger } = useWebHaptics();
  const { code, more } = tabs[at]!;
  return (
    <div>
      <div className={styles.controls}>
        {tabs.map(({ name }, i) => {
          const Logo = LOGOS[name];
          return (
            <Button
              key={name}
              type="button"
              // Not `disabled`: that drops the selected one from the tab order.
              aria-pressed={at === i}
              onClick={() => {
                trigger("selection");
                setAt(i);
              }}
              aria-label={`View example for ${name}`}
            >
              <span className={styles.logo}>
                <Logo />
              </span>
              <span className={styles.name}>{name}</span>
            </Button>
          );
        })}
      </div>
      <CodeBlock code={code}>
        <TextMorph>{code}</TextMorph>
      </CodeBlock>
      {more && (
        <Box as="div" gap={16} flexDirection="column" alignItems="flex-start">
          <p>{inline(more.note)}</p>
          <CodeBlock code={more.code} />
        </Box>
      )}
    </div>
  );
};
