import { mkdir } from "node:fs/promises";
import path from "node:path";
import { build } from "esbuild";

const rootDir = process.cwd();
const entryPoint = path.join(rootDir, "src/design/motion/runtime-entry.ts");
const outDir = path.join(rootDir, "public");
const outfile = path.join(outDir, "vk-motion-runtime.js");

await mkdir(outDir, { recursive: true });

await build({
  entryPoints: [entryPoint],
  outfile,
  bundle: true,
  minify: true,
  format: "iife",
  platform: "browser",
  target: ["es2020"],
  treeShaking: true,
  legalComments: "none",
});

console.log(`Built ${path.relative(rootDir, outfile)}`);
