import fs from "node:fs";
import path from "node:path";
import { strFromU8, unzipSync } from "fflate";

const KITS = [
  { slug: "neo-brutalism", zip: "neo-brutalism-kit.zip", prefix: "nb" },
  { slug: "claymorphism", zip: "claymorphism-kit.zip", prefix: "cl" },
  { slug: "glassmorphism", zip: "glassmorphism-kit.zip", prefix: "gl" },
  { slug: "liquid-glass", zip: "liquid-glass-fluid-kit.zip", prefix: "nb" },
  { slug: "maximalism", zip: "maximalism-ui-kit.zip", prefix: "mx" },
  { slug: "neumorphism", zip: "neumorphism-kit.zip", prefix: "nm" },
];

const rootDir = process.cwd();
const outDir = path.join(rootDir, "src", "design", "kits");
fs.mkdirSync(outDir, { recursive: true });

function convertOnclickAttrs(html, prefix) {
  return html.replace(/\s+onclick="([^"]*)"/gi, (_m, expr) => {
    if (/Theme\(\)/.test(expr)) return ' data-vk-kit-action="toggle-theme"';
    if (/Toast\([^)]*error/.test(expr)) return ' data-vk-kit-action="toast-error"';
    if (/Toast\(/.test(expr)) return ' data-vk-kit-action="toast-ok"';
    if (/mm\.showModal\(\)/.test(expr)) return ' data-vk-kit-action="dialog-open"';
    if (/mm\.close\(\)/.test(expr)) return ' data-vk-kit-action="dialog-close"';
    if (/anim-shake/.test(expr)) {
      return ` data-vk-kit-action="shake:${prefix}-anim-shake"`;
    }
    return "";
  });
}

function patchExtractedBaseCss(slug, rawCss) {
  let cleaned = rawCss.replace(/\r\n/g, "\n").trimEnd();
  // Keep checkbox/radio boxes square when inside flex labels with wrapping text.
  cleaned = cleaned.replace(
    /(\.(?:nb|cl|gl|mx|nm)-check input\{[^}]*width:(\d+px);height:\2;)(?!flex:)/g,
    "$1flex:0 0 $2;",
  );
  if (slug === "claymorphism") {
    cleaned = cleaned.replace(
      /(\.cl-check input\{--cl-c:var\(--cl-field\);appearance:none;width:30px;height:30px;)(?!flex:)/,
      "$1flex:0 0 30px;",
    );
  }
  switch (slug) {
    case "claymorphism":
      return (
        `${cleaned}\n` +
        `.cl-check input.cl-switch{--cl-c:var(--cl-field);appearance:none;display:block;place-content:normal;flex:0 0 62px;width:62px;min-width:62px;height:34px;min-height:34px;padding:0;margin:0;border-radius:99px;background:var(--cl-c);position:relative;cursor:pointer;box-shadow:var(--cl-sh-in);transition:background .22s cubic-bezier(.34,1.56,.64,1),box-shadow .2s ease}\n` +
        `.cl-check input.cl-switch::after{content:"";position:absolute;top:4px;left:4px;width:26px;height:26px;border-radius:50%;background:#fff;clip-path:none;box-shadow:2px 3px 6px color-mix(in srgb,var(--cl-lo) 40%,transparent),inset -3px -3px 5px rgba(120,100,200,.25),inset 2px 2px 4px #fff;transform:translateX(0);transition:transform .26s cubic-bezier(.34,1.56,.64,1),background .2s ease}\n` +
        `.cl-check input.cl-switch:checked{--cl-c:var(--cl-primary);background:var(--cl-c);box-shadow:var(--cl-sh-in)}\n` +
        `.cl-check input.cl-switch[type=checkbox]:checked::after{content:"";left:4px;width:26px;height:26px;background:#fff;clip-path:none;transform:translateX(28px)}\n` +
        `.cl-check input.cl-switch:focus-visible{outline:3px solid var(--cl-primary);outline-offset:3px}\n` +
        `.cl-check input.cl-switch:disabled{opacity:.55;cursor:not-allowed}\n` +
        `[data-theme="dark"] .cl-btn--white,[data-theme="dark"] .cl-btn--ghost{color:var(--cl-fg)}\n` +
        `@media (prefers-reduced-motion:reduce){.cl-check input.cl-switch,.cl-check input.cl-switch::after{transition:none}}\n`
      );
    case "liquid-glass":
      return (
        `${cleaned}\n` +
        `[data-theme="dark"] .nb-btn{--nb-ink:#e9f3ff;color:var(--nb-fg);background:var(--nb-surface);border:var(--nb-border);box-shadow:var(--nb-shadow-sm)}\n` +
        `[data-theme="dark"] .nb-btn:hover{background:rgba(42,68,104,.82);color:var(--nb-fg);box-shadow:var(--nb-shadow)}\n` +
        `[data-theme="dark"] .nb-btn--primary{background:linear-gradient(135deg,rgba(74,143,231,.88),rgba(56,118,214,.92));color:#ffffff;border-color:rgba(255,255,255,.28)}\n` +
        `[data-theme="dark"] .nb-btn--white{background:rgba(255,255,255,.14);color:var(--nb-fg)}\n` +
        `[data-theme="dark"] .nb-btn--ghost{background:rgba(255,255,255,.08);color:var(--nb-fg);box-shadow:none}\n` +
        `[data-theme="dark"] .nb-btn--pink,[data-theme="dark"] .nb-btn--blue,[data-theme="dark"] .nb-btn--green,[data-theme="dark"] .nb-btn--red{color:#17243b}\n` +
        `[data-theme="dark"] .nb-badge{color:var(--nb-fg);background:rgba(255,255,255,.12);border:1px solid rgba(255,255,255,.18)}\n` +
        `[data-theme="dark"] .nb-badge--pink,[data-theme="dark"] .nb-badge--blue,[data-theme="dark"] .nb-badge--green,[data-theme="dark"] .nb-badge--red{color:#161616}\n`
      );
    case "neo-brutalism":
      return `${cleaned}\n[data-theme="dark"] .nb-btn--ghost{color:var(--nb-fg);box-shadow:none}\n`;
    case "maximalism":
      return `${cleaned}\n[data-theme="dark"] .mx-btn--ghost{color:var(--mx-fg);box-shadow:none}\n`;
    default:
      return `${cleaned}\n`;
  }
}

function toCamelCase(slug) {
  return slug.replace(/-([a-z])/g, (_, c) => c.toUpperCase());
}

for (const kit of KITS) {
  const zipPath = path.join(rootDir, "design", kit.zip);
  const files = unzipSync(fs.readFileSync(zipPath));
  const entries = Object.keys(files);

  const baseEntry = entries.find(
    (e) => /\/css\/[^/]+\.css$/.test(e) && !e.endsWith("-extras.css"),
  );
  const extrasEntry = entries.find((e) => e.endsWith("-extras.css"));
  const htmlEntry = entries.find((e) => e.endsWith("/index.html"));
  const spriteEntry = entries.find((e) => e.endsWith("/icons/sprite.svg"));
  const tokensEntry = entries.find((e) => e.endsWith("/tokens/tokens.json"));

  if (!baseEntry || !extrasEntry || !htmlEntry || !spriteEntry || !tokensEntry) {
    throw new Error(`Missing required entries in ${kit.zip}`);
  }

  const baseCss = patchExtractedBaseCss(kit.slug, strFromU8(files[baseEntry]));
  const extrasCss = strFromU8(files[extrasEntry]).replace(/\r\n/g, "\n");
  const rawSprite = strFromU8(files[spriteEntry]).replace(/\r\n/g, "\n").trim();
  const spriteSvg = rawSprite.replace(/<svg\b([^>]*)>/i, (_m, attrs) => {
    const cleaned = attrs
      .replace(/\s+style="[^"]*"/gi, "")
      .replace(/\s+aria-hidden="[^"]*"/gi, "");
    return `<svg${cleaned} style="position:absolute;width:0;height:0;overflow:hidden" aria-hidden="true">`;
  });

  const tokensJson = JSON.parse(strFromU8(files[tokensEntry]));
  const rawHtml = strFromU8(files[htmlEntry]).replace(/\r\n/g, "\n");

  const styleMatches = [...rawHtml.matchAll(/<style>([\s\S]*?)<\/style>/gi)];
  const inlineHeadCss = styleMatches.map((m) => m[1].trim()).join("\n");

  const bodyMatch = /<body[^>]*>([\s\S]*?)<\/body>/i.exec(rawHtml);
  if (!bodyMatch) {
    throw new Error(`No <body> found in ${kit.zip}`);
  }

  let bodyHtml = bodyMatch[1]
    .replace(
      /<svg[^>]*>\s*(?:<defs>[\s\S]*?<\/defs>)?\s*<symbol[\s\S]*?<\/svg>/i,
      "",
    )
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "")
    .trim();
  bodyHtml = convertOnclickAttrs(bodyHtml, kit.prefix);

  // Also ensure remaining onclick doesn't exist
  if (/\sonclick=/i.test(bodyHtml)) {
    throw new Error(`Unhandled onclick remaining in ${kit.zip}`);
  }

  const exportName = `${toCamelCase(kit.slug)}KitAsset`;
  const tsContent =
    `// Generated from design/${kit.zip}. Re-run scripts/extract-design-kits.mjs to update.\n` +
    `export const ${exportName} = {\n` +
    `  slug: ${JSON.stringify(kit.slug)} as const,\n` +
    `  prefix: ${JSON.stringify(kit.prefix)} as const,\n` +
    `  googleFontsUrl: ${JSON.stringify(tokensJson.font.googleFontsUrl)},\n` +
    `  inlineHeadCss: ${JSON.stringify(inlineHeadCss)},\n` +
    `  baseCss: ${JSON.stringify(baseCss)},\n` +
    `  extrasCss: ${JSON.stringify(extrasCss)},\n` +
    `  spriteSvg: ${JSON.stringify(spriteSvg)},\n` +
    `  catalogBodyHtml: ${JSON.stringify(bodyHtml)},\n` +
    `} as const;\n`;

  fs.writeFileSync(path.join(outDir, `${kit.slug}.ts`), tsContent, "utf8");
  console.log(
    `Extracted ${kit.slug}: base=${baseCss.length}B extras=${extrasCss.length}B body=${bodyHtml.length}B sprite=${spriteSvg.length}B`,
  );
}

const indexContent = `import { claymorphismKitAsset } from "@/design/kits/claymorphism";
import { glassmorphismKitAsset } from "@/design/kits/glassmorphism";
import { liquidGlassKitAsset } from "@/design/kits/liquid-glass";
import { maximalismKitAsset } from "@/design/kits/maximalism";
import { neoBrutalismKitAsset } from "@/design/kits/neo-brutalism";
import { neumorphismKitAsset } from "@/design/kits/neumorphism";

export type KitAssetSlug =
  | "neo-brutalism"
  | "claymorphism"
  | "glassmorphism"
  | "liquid-glass"
  | "maximalism"
  | "neumorphism";

export interface DesignKitAsset {
  readonly slug: KitAssetSlug;
  readonly prefix: "nb" | "cl" | "gl" | "mx" | "nm";
  readonly googleFontsUrl: string;
  readonly inlineHeadCss: string;
  readonly baseCss: string;
  readonly extrasCss: string;
  readonly spriteSvg: string;
  readonly catalogBodyHtml: string;
}

export const DESIGN_KIT_ASSETS: Record<KitAssetSlug, DesignKitAsset> = {
  "neo-brutalism": neoBrutalismKitAsset,
  claymorphism: claymorphismKitAsset,
  glassmorphism: glassmorphismKitAsset,
  "liquid-glass": liquidGlassKitAsset,
  maximalism: maximalismKitAsset,
  neumorphism: neumorphismKitAsset,
};
`;

fs.writeFileSync(path.join(outDir, "index.ts"), indexContent, "utf8");
console.log("Generated src/design/kits/index.ts");
