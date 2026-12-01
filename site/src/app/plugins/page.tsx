import type { Metadata } from "next";
import { Plugins } from "@/surfaces/plugins";
import { NAMES, type PluginName } from "@/surfaces/plugins/catalog";
import { readOptions, readSource } from "@/surfaces/plugins/read";

export const metadata: Metadata = {
  title: "Plugins • Torph",
  description: `Plugins change how torph cuts text up and how it moves: ${NAMES.join(", ")}, each with its source.`,
};

const each = <T,>(read: (name: PluginName) => T) =>
  Object.fromEntries(NAMES.map((name) => [name, read(name)])) as Record<
    PluginName,
    T
  >;

export default function Page() {
  return <Plugins sources={each(readSource)} options={each(readOptions)} />;
}
