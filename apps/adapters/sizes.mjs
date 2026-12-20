import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";
import { transform } from "esbuild";
import { transformAsync } from "@babel/core";
import linker from "@angular/compiler-cli/linker/babel";

export async function checkSizes() {
  for (const name of ["element", "angular"]) {
    const filename = fileURLToPath(import.meta.resolve("torph/" + name));
    const raw = await readFile(filename, "utf8");
    const linked =
      name === "angular"
        ? (
            await transformAsync(raw, {
              filename,
              plugins: [linker],
              configFile: false,
              babelrc: false,
            })
          ).code
        : raw;
    const { code } = await transform(linked, {
      target: "es2022",
      format: "esm",
      minify: true,
      treeShaking: true,
      define: { ngDevMode: "false" },
    });
    const gzip = gzipSync(code).length;
    console.log(
      name,
      "ESM",
      Buffer.byteLength(raw),
      "gzip",
      gzipSync(raw).length,
      "production gzip",
      gzip,
    );
    if (gzip > 1024)
      throw Error(name + " adapter exceeds 1 KiB gzip, excluding imports");
  }
}
