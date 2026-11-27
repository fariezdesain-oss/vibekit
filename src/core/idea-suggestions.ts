import {
  getPlatformLabel,
  getStorageLabel,
  isTemplateCompatibleWithCriteria,
  normalizePlatforms,
  type StorageMode,
  type TargetPlatform,
  type TemplateMatchCandidate,
} from "@/core/templates";

export interface IdeaTemplateCandidate extends TemplateMatchCandidate {
  name: string;
  description?: string;
  stack: TemplateMatchCandidate["stack"] & {
    frontend?: string;
    backend?: string;
    database?: string;
    items?: string[];
  };
}

export interface IdeaSuggestions {
  platforms: TargetPlatform[];
  storageMode: StorageMode | null;
  templateSlugs: string[];
}

export type IdeaSuggestionAction =
  | {
      key: string;
      kind: "platform";
      value: TargetPlatform;
      label: string;
    }
  | {
      key: string;
      kind: "storage";
      value: StorageMode;
      label: string;
    }
  | {
      key: string;
      kind: "template";
      value: string;
      label: string;
      templateName: string;
    };

const NEGATION_TOKENS = new Set([
  "bukan",
  "jangan",
  "tanpa",
  "tidak",
  "tak",
  "ga",
  "gak",
  "nggak",
  "enggak",
  "belum",
  "no",
  "not",
  "without",
  "avoid",
  "never",
  "dont",
  "don't",
  "isnt",
  "isn't",
]);

const CONTRAST_TOKENS = new Set([
  "tapi",
  "tetapi",
  "melainkan",
  "namun",
  "but",
  "instead",
  "rather",
]);

interface PhraseRule<T extends string> {
  phrase: string;
  target: T;
  bypassInternalNegation?: boolean;
  maskOnMatch?: boolean;
}

const STORAGE_PHRASE_RULES: readonly PhraseRule<StorageMode>[] = [
  { phrase: "non-lokal", target: "non_local", maskOnMatch: true },
  { phrase: "non lokal", target: "non_local", maskOnMatch: true },
  { phrase: "non-local", target: "non_local", maskOnMatch: true },
  { phrase: "non local", target: "non_local", maskOnMatch: true },
  {
    phrase: "tanpa internet",
    target: "local",
    bypassInternalNegation: true,
    maskOnMatch: true,
  },
  {
    phrase: "tidak butuh internet",
    target: "local",
    bypassInternalNegation: true,
    maskOnMatch: true,
  },
  {
    phrase: "tidak perlu internet",
    target: "local",
    bypassInternalNegation: true,
    maskOnMatch: true,
  },
  {
    phrase: "tanpa server",
    target: "local",
    bypassInternalNegation: true,
    maskOnMatch: true,
  },
  {
    phrase: "tidak perlu server",
    target: "local",
    bypassInternalNegation: true,
    maskOnMatch: true,
  },
  {
    phrase: "offline-first",
    target: "local",
    bypassInternalNegation: true,
    maskOnMatch: true,
  },
  {
    phrase: "offline first",
    target: "local",
    bypassInternalNegation: true,
    maskOnMatch: true,
  },
];

const PLATFORM_PHRASE_RULES: readonly PhraseRule<TargetPlatform>[] = [
  { phrase: "flutter desktop", target: "desktop", maskOnMatch: true },
];

const PLATFORM_KEYWORDS: Record<TargetPlatform, readonly string[]> = {
  web: [
    "website",
    "web app",
    "webapp",
    "berbasis web",
    "aplikasi web",
    "portal web",
    "web",
    "browser",
    "saas",
    "landing page",
    "next.js",
    "nextjs",
    "astro",
    "tanstack start",
    "pwa",
  ],
  desktop: [
    "desktop app",
    "aplikasi desktop",
    "desktop",
    "electron",
    "tauri",
    "windows app",
    "macos app",
    "aplikasi pc",
    "program pc",
  ],
  mobile: [
    "mobile app",
    "aplikasi mobile",
    "aplikasi hp",
    "mobile",
    "android",
    "ios",
    "react native",
    "expo",
    "flutter",
    "smartphone",
  ],
};

const STORAGE_KEYWORDS: Record<StorageMode, readonly string[]> = {
  non_local: [
    "cloud",
    "postgres",
    "postgresql",
    "supabase",
    "neon",
    "mysql",
    "mariadb",
    "mongodb",
    "firebase",
    "firestore",
    "online sync",
    "multi-cabang",
    "multi cabang",
    "multi-user",
    "multi user",
    "server pusat",
    "database pusat",
    "database online",
  ],
  local: [
    "offline",
    "sqlite",
    "indexeddb",
    "dexie",
    "localstorage",
    "libsql",
    "better-sqlite3",
    "database lokal",
    "penyimpanan lokal",
    "simpan lokal",
    "lokal",
    "local",
  ],
};

interface TemplateKeywordRule {
  aliases: readonly string[];
  stackTag: string;
  weight: number;
}

const TEMPLATE_KEYWORD_RULES: readonly TemplateKeywordRule[] = [
  { aliases: ["next.js", "nextjs"], stackTag: "nextjs", weight: 4 },
  { aliases: ["tanstack start", "tanstack"], stackTag: "tanstack", weight: 4 },
  { aliases: ["astro"], stackTag: "astro", weight: 4 },
  { aliases: ["tauri", "tauri 2"], stackTag: "tauri", weight: 4 },
  { aliases: ["electron"], stackTag: "electron", weight: 4 },
  { aliases: ["flutter"], stackTag: "flutter", weight: 4 },
  { aliases: ["expo", "react native"], stackTag: "expo", weight: 4 },
  {
    aliases: ["pwa", "indexeddb", "dexie", "dexie.js"],
    stackTag: "indexeddb",
    weight: 4,
  },
  { aliases: ["supabase"], stackTag: "supabase", weight: 4 },
  { aliases: ["turborepo", "monorepo"], stackTag: "monorepo", weight: 4 },
  { aliases: ["hono"], stackTag: "hono", weight: 2 },
  { aliases: ["express"], stackTag: "express", weight: 2 },
  { aliases: ["drizzle"], stackTag: "drizzle", weight: 2 },
  { aliases: ["libsql"], stackTag: "libsql", weight: 2 },
  {
    aliases: ["sqlite", "better-sqlite3"],
    stackTag: "sqlite",
    weight: 2,
  },
  { aliases: ["postgres", "postgresql"], stackTag: "postgresql", weight: 2 },
];

const TEMPLATE_MIN_SCORE = 4;

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function buildPhraseRegex(phrase: string): RegExp {
  const normalized = escapeRegex(phrase.toLowerCase()).replace(/\s+/g, "\\s+");
  return new RegExp(`(?<![a-z0-9])${normalized}(?![a-z0-9])`, "g");
}

function isNegatedInClause(clause: string, matchIndex: number): boolean {
  const before = clause.slice(0, matchIndex).trim();
  if (!before) return false;
  const tokens = before
    .split(/[^a-z0-9']+/i)
    .filter(Boolean)
    .slice(-4);
  for (let i = tokens.length - 1; i >= 0; i -= 1) {
    const token = tokens[i]!;
    if (CONTRAST_TOKENS.has(token)) {
      return false;
    }
    if (NEGATION_TOKENS.has(token)) {
      return true;
    }
  }
  return false;
}

function maskSpan(source: string, start: number, length: number): string {
  return (
    source.slice(0, start) +
    " ".repeat(length) +
    source.slice(start + length)
  );
}

function hasPositivePhraseMatch(clause: string, phrase: string): boolean {
  const regex = buildPhraseRegex(phrase);
  for (const match of clause.matchAll(regex)) {
    const idx = match.index ?? 0;
    if (!isNegatedInClause(clause, idx)) {
      return true;
    }
  }
  return false;
}

function normalizeTemplateHaystack(tpl: IdeaTemplateCandidate): string {
  const parts = [
    tpl.slug,
    tpl.name,
    tpl.stack.frontend ?? "",
    tpl.stack.backend ?? "",
    tpl.stack.database ?? "",
    ...(tpl.stack.items ?? []),
  ];
  return parts
    .join(" ")
    .toLowerCase()
    .replace(/next\.js/g, "nextjs")
    .replace(/dexie\.js/g, "dexie");
}

function templateContainsStackTag(haystack: string, tag: string): boolean {
  if (tag === "nextjs") {
    return haystack.includes("nextjs") || haystack.includes("next.js");
  }
  if (tag === "indexeddb") {
    return (
      haystack.includes("indexeddb") ||
      haystack.includes("pwa") ||
      haystack.includes("dexie")
    );
  }
  if (tag === "postgresql") {
    return haystack.includes("postgresql") || haystack.includes("postgres");
  }
  return haystack.includes(tag);
}

/**
 * Extracts platform, storage mode, and starter template hints from free-form idea text
 * while respecting local clause boundaries and negations.
 */
export function detectIdeaSuggestions<T extends IdeaTemplateCandidate>(
  idea: string,
  templates: readonly T[],
  currentCriteria?: {
    platforms?: readonly TargetPlatform[];
    storageMode?: StorageMode | null;
  },
): IdeaSuggestions {
  const trimmed = idea.trim();
  if (trimmed.length < 4) {
    return { platforms: [], storageMode: null, templateSlugs: [] };
  }

  const MAX_SUGGESTION_SCAN_CHARS = 12_000;
  const scanSource =
    trimmed.length > MAX_SUGGESTION_SCAN_CHARS
      ? trimmed.slice(0, MAX_SUGGESTION_SCAN_CHARS)
      : trimmed;

  const clauses = scanSource
    .toLowerCase()
    .replace(/\bnext\.js\b/g, "nextjs")
    .replace(/\bdexie\.js\b/g, "dexie")
    .split(/[.,;!?\n()]+/)
    .map((part) => part.trim())
    .filter(Boolean);

  const detectedPlatforms = new Set<TargetPlatform>();
  let hasLocalSignal = false;
  let hasNonLocalSignal = false;
  const positiveStackTags = new Map<string, number>();

  for (const originalClause of clauses) {
    let workingClause = originalClause;

    for (const rule of STORAGE_PHRASE_RULES) {
      const regex = buildPhraseRegex(rule.phrase);
      for (const match of workingClause.matchAll(regex)) {
        const idx = match.index ?? 0;
        if (!isNegatedInClause(workingClause, idx)) {
          if (rule.target === "local") hasLocalSignal = true;
          else hasNonLocalSignal = true;
        }
        if (rule.maskOnMatch) {
          workingClause = maskSpan(workingClause, idx, match[0].length);
        }
      }
    }

    for (const rule of TEMPLATE_KEYWORD_RULES) {
      if (
        rule.aliases.some((alias) => hasPositivePhraseMatch(workingClause, alias))
      ) {
        const prev = positiveStackTags.get(rule.stackTag) ?? 0;
        if (rule.weight > prev) {
          positiveStackTags.set(rule.stackTag, rule.weight);
        }
      }
    }

    for (const rule of PLATFORM_PHRASE_RULES) {
      const regex = buildPhraseRegex(rule.phrase);
      for (const match of workingClause.matchAll(regex)) {
        const idx = match.index ?? 0;
        if (!isNegatedInClause(workingClause, idx)) {
          detectedPlatforms.add(rule.target);
        }
        if (rule.maskOnMatch) {
          workingClause = maskSpan(workingClause, idx, match[0].length);
        }
      }
    }

    for (const [platform, phrases] of Object.entries(PLATFORM_KEYWORDS) as [
      TargetPlatform,
      readonly string[],
    ][]) {
      if (phrases.some((phrase) => hasPositivePhraseMatch(workingClause, phrase))) {
        detectedPlatforms.add(platform);
      }
    }

    if (
      STORAGE_KEYWORDS.non_local.some((phrase) =>
        hasPositivePhraseMatch(workingClause, phrase),
      )
    ) {
      hasNonLocalSignal = true;
    }

    if (
      STORAGE_KEYWORDS.local.some((phrase) =>
        hasPositivePhraseMatch(workingClause, phrase),
      )
    ) {
      hasLocalSignal = true;
    }
  }

  const platforms = normalizePlatforms([...detectedPlatforms]);
  const storageMode: StorageMode | null =
    hasLocalSignal && hasNonLocalSignal
      ? null
      : hasNonLocalSignal
        ? "non_local"
        : hasLocalSignal
          ? "local"
          : null;

  const effectivePlatforms = normalizePlatforms([
    ...(currentCriteria?.platforms ?? []),
    ...platforms,
  ]);
  const effectiveStorageMode =
    currentCriteria?.storageMode ?? storageMode ?? null;

  const scoredTemplates: { tpl: T; score: number; extraPlatforms: number }[] =
    [];
  for (const tpl of templates) {
    let score = 0;
    const normalizedSlug = tpl.slug.toLowerCase();
    const normalizedName = tpl.name
      .toLowerCase()
      .replace(/\bnext\.js\b/g, "nextjs")
      .replace(/\bdexie\.js\b/g, "dexie")
      .replace(/\s*\+\s*/g, " ");

    const slugMatched = clauses.some((clause) =>
      hasPositivePhraseMatch(clause, normalizedSlug),
    );
    if (slugMatched) score += 10;

    const nameMatched = clauses.some((clause) =>
      hasPositivePhraseMatch(clause.replace(/\s*\+\s*/g, " "), normalizedName),
    );
    if (nameMatched) score += 8;

    const haystack = normalizeTemplateHaystack(tpl);
    for (const [tag, weight] of positiveStackTags.entries()) {
      if (templateContainsStackTag(haystack, tag)) {
        score += weight;
      }
    }

    if (score < TEMPLATE_MIN_SCORE) continue;

    if (
      !isTemplateCompatibleWithCriteria(tpl, {
        platforms: effectivePlatforms,
        storageMode: effectiveStorageMode,
      })
    ) {
      continue;
    }

    const tplPlatforms =
      tpl.stack.platforms && tpl.stack.platforms.length > 0
        ? tpl.stack.platforms
        : (["web"] as TargetPlatform[]);
    const extraPlatforms =
      effectivePlatforms.length > 0
        ? tplPlatforms.filter((p) => !effectivePlatforms.includes(p)).length
        : 0;

    scoredTemplates.push({ tpl, score, extraPlatforms });
  }

  const hasExactPlatformFit = scoredTemplates.some(
    (item) => item.extraPlatforms === 0,
  );
  const narrowedTemplates =
    effectivePlatforms.length > 0 && hasExactPlatformFit
      ? scoredTemplates.filter(
          (item) => item.extraPlatforms === 0 || item.score >= 8,
        )
      : scoredTemplates;

  narrowedTemplates.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    if (a.extraPlatforms !== b.extraPlatforms) {
      return a.extraPlatforms - b.extraPlatforms;
    }
    return a.tpl.sortOrder - b.tpl.sortOrder;
  });

  const templateSlugs = narrowedTemplates
    .slice(0, 2)
    .map((item) => item.tpl.slug);

  return {
    platforms,
    storageMode,
    templateSlugs,
  };
}

/**
 * Filters detected suggestions down to pending, un-dismissed 1-click UI actions.
 */
export function buildPendingIdeaSuggestions<T extends IdeaTemplateCandidate>(params: {
  idea: string;
  templates: readonly T[];
  selectedPlatforms: readonly TargetPlatform[];
  selectedStorageMode: StorageMode | null;
  selectedTemplateSlug: string | null;
  dismissedKeys: ReadonlySet<string>;
  language?: "id" | "en";
}): IdeaSuggestionAction[] {
  const {
    idea,
    templates,
    selectedPlatforms,
    selectedStorageMode,
    selectedTemplateSlug,
    dismissedKeys,
    language = "id",
  } = params;

  const detected = detectIdeaSuggestions(idea, templates, {
    platforms: selectedPlatforms,
    storageMode: selectedStorageMode,
  });

  const actions: IdeaSuggestionAction[] = [];

  for (const platform of detected.platforms) {
    if (selectedPlatforms.includes(platform)) continue;
    const key = `platform:${platform}`;
    if (dismissedKeys.has(key)) continue;
    actions.push({
      key,
      kind: "platform",
      value: platform,
      label: getPlatformLabel(platform, language),
    });
  }

  if (selectedStorageMode === null && detected.storageMode !== null) {
    const key = `storage:${detected.storageMode}`;
    if (!dismissedKeys.has(key)) {
      actions.push({
        key,
        kind: "storage",
        value: detected.storageMode,
        label: `DB ${getStorageLabel(detected.storageMode, language)}`,
      });
    }
  }

  if (selectedTemplateSlug === null && detected.templateSlugs.length > 0) {
    const templateMap = new Map(templates.map((t) => [t.slug, t]));
    for (const slug of detected.templateSlugs) {
      const tpl = templateMap.get(slug);
      if (!tpl) continue;
      const key = `template:${slug}`;
      if (dismissedKeys.has(key)) continue;
      actions.push({
        key,
        kind: "template",
        value: slug,
        label: tpl.name,
        templateName: tpl.name,
      });
    }
  }

  return actions;
}
