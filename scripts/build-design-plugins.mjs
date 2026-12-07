import { mkdir, readdir } from "node:fs/promises";
import path from "node:path";
import { build } from "esbuild";

const rootDir = process.cwd();
const runtimeDir = path.join(rootDir, "src/design/plugins/runtime");
const outDir = path.join(rootDir, "public/vk-plugins");

await mkdir(outDir, { recursive: true });

const files = (await readdir(runtimeDir))
  .filter((name) => name.endsWith(".ts"))
  .sort();

for (const file of files) {
  const id = file.replace(/\.ts$/, "");
  await build({
    entryPoints: [path.join(runtimeDir, file)],
    outfile: path.join(outDir, `${id}.js`),
    bundle: true,
    minify: true,
    format: "iife",
    platform: "browser",
    target: ["es2020"],
    treeShaking: true,
    legalComments: "none",
  });
}

console.log(
  `Built ${files.length} DesignKit plugin runtime(s) to ${path.relative(rootDir, outDir)}`,
);
