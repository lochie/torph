import createMDX from "@next/mdx";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  pageExtensions: ["ts", "tsx", "mdx"],
  transpilePackages: ["torph", "@torph/test-cases"],
  images: { remotePatterns: [{ protocol: "https", hostname: "lochie.me" }] },
  // The testbench was the playground; old links still land on it.
  redirects: async () => [
    { source: "/playground", destination: "/testbench", permanent: true },
  ],
};

// By name, not import: Turbopack only takes serialisable loader options.
const withMDX = createMDX({ options: { remarkPlugins: [["remark-gfm"]] } });

export default withMDX(nextConfig);
