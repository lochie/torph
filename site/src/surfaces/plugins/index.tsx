"use client";

import Link from "next/link";
import React, { type ComponentType } from "react";

import { CodeBlock } from "@/components/codeblock";
import { CopyButton } from "@/components/copy-button";
import { Footer } from "@/components/footer";
import { Header } from "@/components/header";
import { BlurDemo } from "./blur";
import { ScrambleDemo } from "./scramble";
import { ChoreographyDemo } from "./choreography";
import { WordsDemo } from "./words";
import { FlapDemo } from "./flap";
import { TypewriterDemo } from "./typewriter";
import { TokensDemo } from "./tokens";
import { CountdownDemo, OdometerDemo } from "./odometer";
import { WaveDemo } from "./wave";
import { CaselessDemo } from "./caseless";
import { SquashDemo } from "./squash";
import { RedlineCodeDemo } from "./redline";
import { CountupDemo } from "./countup";
import { RowsDemo } from "./rows";
import { TrendDemo } from "./trend";
import { RevealDemo } from "./reveal";
import { SmokeDemo } from "./smoke";
import { GlitchDemo } from "./glitch";
import { NeonDemo } from "./neon";
import { ShatterDemo } from "./shatter";
import { StampDemo } from "./stamp";
import { RollDemo } from "./roll";
import { LookalikeDemo } from "./lookalike";
import { MaskDemo } from "./mask";
import { SlotDemo } from "./slot";
import { DissolveDemo } from "./dissolve";
import { RippleDemo } from "./ripple";
import { InflateDemo } from "./inflate";
import { GROUPS, type PluginName } from "./catalog";
import { PluginName as PluginNameContext } from "./compare";
import { Showcase } from "./showcase";
import styles from "./styles.module.scss";

/** Each plugin's demo; a missing one is a type error. `wide` is too wide for half the grid. */
const DEMOS: Record<PluginName, { Demo: ComponentType; wide?: boolean }> = {
  mask: { Demo: MaskDemo, wide: true },
  blur: { Demo: BlurDemo },
  choreography: { Demo: ChoreographyDemo },
  words: { Demo: WordsDemo },
  odometer: {
    Demo: () => (
      <>
        <OdometerDemo />
        <CountdownDemo />
      </>
    ),
    wide: true,
  },
  countup: { Demo: CountupDemo },
  trend: { Demo: TrendDemo },
  roll: { Demo: RollDemo },
  slot: { Demo: SlotDemo },
  reveal: { Demo: RevealDemo },
  flap: { Demo: FlapDemo },
  redline: {
    Demo: () => (
      <>
        <RedlineCodeDemo />
      </>
    ),
    wide: true,
  },
  rows: { Demo: RowsDemo },
  tokens: { Demo: TokensDemo },
  caseless: { Demo: CaselessDemo },
  typewriter: { Demo: TypewriterDemo },
  squash: { Demo: SquashDemo },
  wave: { Demo: WaveDemo },
  stamp: { Demo: StampDemo },
  scramble: { Demo: ScrambleDemo },
  lookalike: { Demo: LookalikeDemo },
  smoke: { Demo: SmokeDemo },
  glitch: { Demo: GlitchDemo },
  neon: { Demo: NeonDemo },
  shatter: { Demo: ShatterDemo },
  dissolve: { Demo: DissolveDemo },
  ripple: { Demo: RippleDemo },
  inflate: { Demo: InflateDemo },
};

const INTRO = `import { blur } from "torph/plugins/blur";

<TextMorph plugins={[blur()]}>
  {value}
</TextMorph>`;

const usage = (name: PluginName) =>
  name === "choreography"
    ? `import { choreography } from "torph/plugins/choreography";
import { dissolve } from "torph/plugins/dissolve";
import { squash } from "torph/plugins/squash";
import { wave } from "torph/plugins/wave";

plugins={[choreography({
  enter: wave(),
  persist: squash(),
  exit: dissolve(),
})]}`
    : `import { ${name} } from "torph/plugins/${name}";\n\nplugins={[${name}()]}`;

const Card = ({
  name,
  Demo,
  wide,
}: {
  name: PluginName;
  Demo: ComponentType;
  wide?: boolean;
}) => (
  <div id={name} className={styles.card} data-wide={wide || undefined}>
    <h2 className={styles.name}>{name}()</h2>
    <div className={styles.stages}>
      <PluginNameContext.Provider value={name}>
        <Demo />
      </PluginNameContext.Provider>
    </div>
    <div className={styles.copy}>
      <CopyButton code={usage(name)} />
    </div>
  </div>
);

export const Plugins = () => (
  <div className={styles.page}>
    <div className={styles.container}>
      <Header />
      <section className={styles.intro}>
        <p>
          A plugin changes how torph cuts text up, how it moves, or both. Each
          of these extends classic(), torph&apos;s own look, so pass one on its
          own and the rest still moves as it does by default.
        </p>
        <CodeBlock code={INTRO} />
        <p>
          How to set, combine and write them is in the{" "}
          <Link href="/docs/plugins">plugin docs</Link>.
        </p>
      </section>

      <Showcase />

      {GROUPS.map((group) => (
        <section key={group.id} id={group.id} className={styles.section}>
          <div className={styles.sectionHead}>
            <h2 className={styles.heading}>{group.title}</h2>
            <p className={styles.summary}>{group.summary}</p>
          </div>
          <div className={styles.grid}>
            {group.plugins.map((plugin) => (
              <Card key={plugin.name} {...plugin} {...DEMOS[plugin.name]} />
            ))}
          </div>
        </section>
      ))}

      <aside className={styles.callout}>
        <div className={styles.calloutText}>
          <h2 className={styles.heading}>Make your own</h2>
          <p className={styles.summary}>
            Check out the guide on writing your own plugins.
          </p>
        </div>
        <Link href="/docs/writing-plugins" className={styles.calloutLink}>
          Create a plugin →
        </Link>
      </aside>

      <Footer />
    </div>
  </div>
);
