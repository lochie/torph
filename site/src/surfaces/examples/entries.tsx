import React, { type ComponentType } from "react";

import {
  BubbleSlider,
  CurrencySwap,
  Delta,
  Dimensions,
  Download,
  Earned,
  ExampleAction,
  ExampleChart,
  ExampleCopy,
  ExampleNumber,
  ExampleResize,
  ExampleRewrite,
  ExampleTicker,
  Filters,
  Greetings,
  HexColour,
  HoldToConfirm,
  Install,
  NumoraField,
  PullToCount,
  RangeShove,
  RatingSlider,
  RelativeTime,
  ReorderList,
  ResultsSummary,
  SharedPlugins,
  SharedText,
  SloshGauge,
  SpinDial,
  SplitBar,
  SqueezeToAbbreviate,
  SquishyNumber,
  Streaming,
  Units,
  Versions,
  Wallet,
} from "@/surfaces/demos";
import { ShowcaseFrame } from "@/surfaces/plugins/showcase";

const PluginLabel = ({ names }: { names: string[] }) => (
  <>
    {names.map((name, i) => (
      <React.Fragment key={name}>
        {i > 0 && " + "}
        <a href={`/plugins#${name}`}>{name}</a>
      </React.Fragment>
    ))}
    {names.length > 1 ? " plugins" : " plugin"}
  </>
);

export type Demo = {
  id?: string;
  label?: React.ReactNode;
  Component: ComponentType;
};

/** Hand-ordered: each section opens with the plainest use of what it covers. */
export const DEMOS: Demo[] = [
  { id: "shared-text", label: "Shared text", Component: SharedText },
  {
    id: "shared-plugins",
    label: "Shared text with blur and scale",
    Component: SharedPlugins,
  },
  { Component: Install },
  { Component: BubbleSlider },
  { Component: RangeShove },
  {
    Component: () => (
      <SpinDial
        ease={{
          stiffness: 150,
          damping: 19,
          mass: 1.2,
        }}
      />
    ),
  },
  {
    label: (
      <>
        <a
          href="https://numeric-input.com/docs/numora/integrations/torph/"
          target="_blank"
          rel="noopener noreferrer"
        >
          Numora
        </a>{" "}
        input
      </>
    ),
    Component: NumoraField,
  },
  { label: <PluginLabel names={["mask"]} />, Component: Streaming },
  { label: <PluginLabel names={["blur"]} />, Component: ExampleCopy },
  { Component: HexColour },
  { Component: Wallet },
  { label: <PluginLabel names={["trend"]} />, Component: Delta },
  { label: <PluginLabel names={["odometer"]} />, Component: Earned },
  { Component: Filters },
  { Component: Greetings },
  { Component: RelativeTime },
  { label: <PluginLabel names={["mask"]} />, Component: Versions },
  { Component: HoldToConfirm },
  { Component: Units },
  { Component: CurrencySwap },
  { Component: ExampleAction },
  { Component: Dimensions },
  { Component: ResultsSummary },

  { label: <PluginLabel names={["mask"]} />, Component: ExampleRewrite },
  { Component: ExampleTicker },
  { label: <PluginLabel names={["odometer"]} />, Component: ExampleChart },
  { label: <PluginLabel names={["odometer"]} />, Component: Download },
  { Component: ReorderList },
  { Component: PullToCount },
  { Component: RatingSlider },
  { Component: SplitBar },

  { Component: ExampleResize },
  { Component: SquishyNumber },
  { Component: SqueezeToAbbreviate },

  {
    label: <PluginLabel names={["slot"]} />,
    Component: () => <ShowcaseFrame id="auth" />,
  },
  {
    label: <PluginLabel names={["flap"]} />,
    Component: () => <ShowcaseFrame id="boarding" />,
  },

  { Component: SloshGauge },
  { Component: ExampleNumber },
];
