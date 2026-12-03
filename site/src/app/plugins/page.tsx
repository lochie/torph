import type { Metadata } from "next";
import { Plugins } from "@/surfaces/plugins";
import { NAMES } from "@/surfaces/plugins/catalog";

export const metadata: Metadata = {
  title: "Plugins • Torph",
  description: `Plugins change how torph cuts text up and how it moves: ${NAMES.join(", ")}.`,
};

export default function Page() {
  return <Plugins />;
}
