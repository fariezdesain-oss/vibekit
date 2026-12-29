import type { PrdSectionName } from "@/lib/schemas/prd";
import { BETTER_AUTH_DOCS_URL, BETTER_AUTH_GUIDE_URI } from "./auth-blueprint";

export type AuthPolicyProvider =
  | "better-auth"
  | "explicit_override"
  | "non_js_or_offline_only"
  | "none";

export interface AuthAdapterHint {
  framework: string;
  database: string;
  packages: string[];
  routePath: string;
  cliCommand: string;
}

export interface ProjectAuthPolicy {
  requiresAuth: boolean;
  enforced: boolean;
  provider: AuthPolicyProvider;
  explicitProviderName: string | null;
  matchedSignals: string[];
  adapterHint: AuthAdapterHint | null;
  advisoryNote: string | null;
}

export interface PrdAuthInspectionResult {
  checked: boolean;
  compliant: boolean;
  warnings: string[];
}

export interface TaskAuthContract {
  provider: "better-auth";
  docs_url: string;
  guide_resource_uri: string;
  packages: string[];
  framework_target: string;
  database_target: string;
  route_path: string;
  cli_command: string;
  required_env: string[];
  forbidden: string[];
}

export interface DetectProjectAuthPolicyInput {
  idea?: string | null;
  answers?: ReadonlyArray<string | null | undefined>;
  features?: ReadonlyArray<{
    key?: string | null;
    title?: string | null;
    description?: string | null;
    sub_features?: ReadonlyArray<{
      title?: string | null;
      description?: string | null;
    }>;
  }>;
  templateSlug?: string | null;
  platforms?: readonly string[] | null;
  storageMode?: string | null;
}

const AUTH_SIGNAL_MATCHERS: ReadonlyArray<{ label: string; pattern: RegExp }> = [
  { label: "login", pattern: /\blog[\s-]?in\b/i },
  { label: "register", pattern: /\bregister\b/i },
  { label: "registrasi", pattern: /\bregistrasi\b/i },
  { label: "daftar akun", pattern: /\bdaftar\s+(?:akun|pengguna|user|member)\b/i },
  { label: "buat akun", pattern: /\bbuat\s+akun\b/i },
  { label: "masuk akun", pattern: /\bmasuk\s+(?:ke\s+)?akun\b/i },
  { label: "sign up", pattern: /\bsign[\s-]?up\b/i },
  { label: "sign in", pattern: /\bsign[\s-]?in\b/i },
  { label: "autentikasi", pattern: /\bautentikasi\b/i },
  { label: "authentication", pattern: /\bauthentication\b/i },
  { label: "auth", pattern: /\bauth\b/i },
  { label: "lupa password", pattern: /\b(?:lupa|reset|ganti|ubah)\s+(?:password|kata\s+sandi)\b/i },
  { label: "verifikasi email", pattern: /\bverifikasi\s+email\b/i },
  { label: "manajemen user", pattern: /\bmanajemen\s+(?:user|pengguna|akun)\b/i },
  { label: "multi-role", pattern: /\bmulti[\s-]?role\b/i },
  { label: "rbac", pattern: /\brbac\b/i },
  { label: "oauth", pattern: /\boauth\b/i },
  { label: "sso", pattern: /\bsso\b/i },
];

const EXPLICIT_PROVIDER_MATCHERS: ReadonlyArray<{ name: string; pattern: RegExp }> = [
  { name: "Clerk", pattern: /\bclerk\b/i },
  { name: "Supabase Auth", pattern: /\bsupabase\s+auth\b/i },
  { name: "Firebase Auth", pattern: /\bfirebase\s+auth\b/i },
  { name: "Auth0", pattern: /\bauth0\b/i },
  { name: "NextAuth / Auth.js", pattern: /\b(?:next[\s-]?auth|auth\.js)\b/i },
  { name: "Keycloak", pattern: /\bkeycloak\b/i },
  { name: "Kinde", pattern: /\bkinde\b/i },
  { name: "WorkOS", pattern: /\bworkos\b/i },
];

const NON_JS_OR_OFFLINE_ONLY_SLUGS = new Set([
  "flutter-desktop-sqlite",
  "flutter-mobile-sqlite",
  "vite-pwa-indexeddb",
  "tauri-react-sqlite",
  "expo-sqlite",
]);

const SUPABASE_BAAS_SLUGS = new Set(["electron-supabase", "expo-supabase"]);

function collectFeatureStrings(
  features?: DetectProjectAuthPolicyInput["features"],
): string[] {
  if (!features || features.length === 0) return [];
  const parts: string[] = [];
  for (const f of features) {
    if (f.key) parts.push(f.key);
    if (f.title) parts.push(f.title);
    if (f.description) parts.push(f.description);
    for (const sub of f.sub_features ?? []) {
      if (sub.title) parts.push(sub.title);
      if (sub.description) parts.push(sub.description);
    }
  }
  return parts;
}

function resolveAdapterHint(params: {
  templateSlug?: string | null;
  platforms?: readonly string[] | null;
  storageMode?: string | null;
}): AuthAdapterHint {
  const slug = params.templateSlug?.trim() || null;
  const platforms = params.platforms ?? [];
  const hasMobile =
    platforms.includes("mobile") ||
    slug === "expo-mobile" ||
    slug === "expo-supabase" ||
    slug === "monorepo-web-mobile-pg" ||
    slug === "monorepo-desktop-mobile-pg" ||
    slug === "monorepo-all-platforms-sync";
  const packages = hasMobile
    ? ["better-auth", "@better-auth/expo"]
    : ["better-auth"];

  if (slug === "nextjs-local-sqlite" || (!slug && params.storageMode === "local")) {
    return {
      framework: "Next.js App Router",
      database: "SQLite / LibSQL + Drizzle ORM (provider: sqlite)",
      packages,
      routePath: "src/app/api/auth/[...all]/route.ts",
      cliCommand: "npx auth@latest generate",
    };
  }
  if (slug === "monorepo-express-tanstack") {
    return {
      framework: "TanStack Start + Express API",
      database: "PostgreSQL + Drizzle ORM (provider: pg)",
      packages,
      routePath: "/api/auth/* (toNodeHandler(auth))",
      cliCommand: "npx auth@latest generate",
    };
  }
  if (slug === "astro-hono-postgres") {
    return {
      framework: "Astro + Hono API",
      database: "PostgreSQL + Drizzle ORM (provider: pg)",
      packages,
      routePath: "/api/auth/* (auth.handler(c.req.raw))",
      cliCommand: "npx auth@latest generate",
    };
  }
  if (slug === "expo-mobile") {
    return {
      framework: "Express API + Expo (React Native)",
      database: "PostgreSQL + Drizzle ORM (provider: pg)",
      packages,
      routePath: "/api/auth/* (toNodeHandler(auth))",
      cliCommand: "npx auth@latest generate",
    };
  }
  if (slug === "tauri-hono-postgres") {
    return {
      framework: "Tauri 2 + Hono API",
      database: "PostgreSQL + Drizzle ORM (provider: pg)",
      packages,
      routePath: "/api/auth/* (auth.handler(c.req.raw))",
      cliCommand: "npx auth@latest generate",
    };
  }
  if (slug === "electron-react-sqlite") {
    return {
      framework: "Electron Main (Node.js) + React",
      database: "SQLite (better-sqlite3)",
      packages,
      routePath: "Node/IPC auth handler atau internal HTTP /api/auth/*",
      cliCommand: "npx auth@latest generate",
    };
  }
  if (
    slug === "monorepo-web-mobile-pg" ||
    slug === "monorepo-desktop-mobile-pg" ||
    slug === "monorepo-web-desktop-pg" ||
    slug === "monorepo-all-platforms-sync"
  ) {
    const dbLabel =
      slug === "monorepo-all-platforms-sync"
        ? "SQLite / LibSQL + Sync API (Drizzle ORM)"
        : "PostgreSQL + Drizzle ORM (provider: pg)";
    return {
      framework: "Turborepo Shared Hono/Next.js API",
      database: dbLabel,
      packages,
      routePath: "/api/auth/[...all]",
      cliCommand: "npx auth@latest generate",
    };
  }
  if (slug && SUPABASE_BAAS_SLUGS.has(slug)) {
    return {
      framework: slug === "expo-supabase" ? "Expo + Backend Node/TS (PostgreSQL Supabase)" : "Electron + Backend Node/TS (PostgreSQL Supabase)",
      database: "Supabase PostgreSQL + Drizzle ORM (provider: pg)",
      packages,
      routePath: "/api/auth/[...all]",
      cliCommand: "npx auth@latest generate",
    };
  }

  return {
    framework: "Next.js App Router",
    database: "PostgreSQL + Drizzle ORM (provider: pg)",
    packages,
    routePath: "src/app/api/auth/[...all]/route.ts",
    cliCommand: "npx auth@latest generate",
  };
}

/**
 * Evaluates whether a VibeKit project requires authentication and whether Better Auth
 * should be automatically enforced based on project idea, answers, features, and template stack.
 */
export function detectProjectAuthPolicy(
  input: DetectProjectAuthPolicyInput,
): ProjectAuthPolicy {
  const directiveCorpus = [input.idea ?? "", ...(input.answers ?? [])]
    .filter((s): s is string => typeof s === "string" && s.trim().length > 0)
    .join("\n");
  const fullCorpus = [
    directiveCorpus,
    ...collectFeatureStrings(input.features),
  ]
    .filter((s) => s.trim().length > 0)
    .join("\n");

  const matchedSignals = AUTH_SIGNAL_MATCHERS.filter((m) =>
    m.pattern.test(fullCorpus),
  ).map((m) => m.label);

  const explicitMatch = EXPLICIT_PROVIDER_MATCHERS.find((m) =>
    m.pattern.test(directiveCorpus),
  );
  if (explicitMatch) {
    return {
      requiresAuth: true,
      enforced: false,
      provider: "explicit_override",
      explicitProviderName: explicitMatch.name,
      matchedSignals,
      adapterHint: null,
      advisoryNote: `Pengguna secara eksplisit memilih ${explicitMatch.name}; kebijakan otomatis Better Auth dinonaktifkan untuk menghormati pilihan tersebut.`,
    };
  }

  if (matchedSignals.length === 0) {
    return {
      requiresAuth: false,
      enforced: false,
      provider: "none",
      explicitProviderName: null,
      matchedSignals: [],
      adapterHint: null,
      advisoryNote: null,
    };
  }

  const slug = input.templateSlug?.trim() || null;
  if (slug && NON_JS_OR_OFFLINE_ONLY_SLUGS.has(slug)) {
    return {
      requiresAuth: true,
      enforced: false,
      provider: "non_js_or_offline_only",
      explicitProviderName: null,
      matchedSignals,
      adapterHint: null,
      advisoryNote: `Template "${slug}" tidak memiliki backend Node.js/TypeScript. Better Auth membutuhkan server JS/TS; sarankan template ber-API (mis. nextjs-local-sqlite, tauri-hono-postgres, expo-mobile, atau monorepo-all-platforms-sync) bila membutuhkan register & login penuh.`,
    };
  }

  const adapterHint = resolveAdapterHint({
    templateSlug: slug,
    platforms: input.platforms,
    storageMode: input.storageMode,
  });

  const advisoryNote =
    slug && SUPABASE_BAAS_SLUGS.has(slug)
      ? `Template "${slug}" menggunakan Supabase: default tetap memakai Better Auth di atas PostgreSQL Supabase (atau sebut "Supabase Auth" secara eksplisit jika ingin memakai auth bawaan Supabase).`
      : null;

  return {
    requiresAuth: true,
    enforced: true,
    provider: "better-auth",
    explicitProviderName: null,
    matchedSignals,
    adapterHint,
    advisoryNote,
  };
}

const BETTER_AUTH_MENTION_RE = /\bbetter[\s-]?auth\b/i;
const MANUAL_AUTH_ANTI_PATTERN_RE =
  /\b(?:jsonwebtoken|next[\s-]?auth|auth\.js|lucia(?:-auth)?|custom\s+jwt|manual\s+jwt)\b/i;

function hasBetterAuthCoreTables(markdown: string): boolean {
  return (
    /\busers?\b/i.test(markdown) &&
    /\bsessions?\b/i.test(markdown) &&
    /\baccounts?\b/i.test(markdown)
  );
}

/**
 * Inspects PRD technical sections (`tech_stack`, `database_schema`, `architecture`)
 * to verify Better Auth alignment when the project's Auth Policy is active.
 */
export function inspectPrdAuthCompliance(
  section: PrdSectionName,
  markdown: string,
  policy: ProjectAuthPolicy,
  language?: string,
): PrdAuthInspectionResult {
  if (
    !policy.enforced ||
    (section !== "tech_stack" &&
      section !== "database_schema" &&
      section !== "architecture")
  ) {
    return { checked: false, compliant: true, warnings: [] };
  }

  const trimmed = markdown.trim();
  const isEn = language === "en";
  const warnings: string[] = [];

  if (section === "tech_stack" || section === "architecture") {
    if (!BETTER_AUTH_MENTION_RE.test(trimmed)) {
      warnings.push(
        isEn
          ? `Auth Policy requires Better Auth (https://better-auth.com/), but PRD section "${section}" does not reference "better-auth" yet.`
          : `Kebijakan Auth proyek ini mewajibkan Better Auth (https://better-auth.com/), namun bagian PRD "${section}" belum mencantumkan "better-auth".`,
      );
    }
    if (MANUAL_AUTH_ANTI_PATTERN_RE.test(trimmed)) {
      warnings.push(
        isEn
          ? `PRD section "${section}" mentions manual JWT or an alternative auth library while Better Auth policy is active.`
          : `Bagian PRD "${section}" menyebut JWT manual atau library auth lain padahal kebijakan Better Auth aktif.`,
      );
    }
  }

  if (section === "database_schema") {
    const hasBetterAuthTables =
      BETTER_AUTH_MENTION_RE.test(trimmed) ||
      hasBetterAuthCoreTables(trimmed);
    if (!hasBetterAuthTables) {
      warnings.push(
        isEn
          ? `PRD section "database_schema" must include Better Auth core tables (user, session, account, verification) generated via Better Auth.`
          : `Bagian PRD "database_schema" belum mencantumkan tabel inti Better Auth (user, session, account, verification).`,
      );
    }
  }

  return {
    checked: true,
    compliant: warnings.length === 0,
    warnings,
  };
}

const AUTH_TASK_KEYWORDS_RE =
  /\b(?:auth|autentikasi|login|log[- ]?in|register|registrasi|signup|sign[- ]?up|signin|sign[- ]?in|akun|session|sesi|password|sandi|role|rbac|permission|izin|middleware|proxy|oauth)\b/i;

/**
 * Returns true if a task belongs to initial foundation setup or touches authentication,
 * sessions, user accounts, or access control.
 */
export function isAuthRelatedTask(task: {
  featureKey?: string | null;
  title?: string | null;
  description?: string | null;
}): boolean {
  if (task.featureKey === "_foundation") return true;
  const combined = `${task.featureKey ?? ""} ${task.title ?? ""} ${task.description ?? ""}`;
  return AUTH_TASK_KEYWORDS_RE.test(combined);
}

/**
 * Builds the structured Better Auth handoff contract injected into `get_next_task`.
 */
export function buildTaskAuthContract(
  policy: ProjectAuthPolicy,
): TaskAuthContract | null {
  if (!policy.enforced || !policy.adapterHint) {
    return null;
  }

  return {
    provider: "better-auth",
    docs_url: BETTER_AUTH_DOCS_URL,
    guide_resource_uri: BETTER_AUTH_GUIDE_URI,
    packages: policy.adapterHint.packages,
    framework_target: policy.adapterHint.framework,
    database_target: policy.adapterHint.database,
    route_path: policy.adapterHint.routePath,
    cli_command: policy.adapterHint.cliCommand,
    required_env: ["BETTER_AUTH_SECRET", "BETTER_AUTH_URL"],
    forbidden: [
      "Dilarang membuat hashing password manual (crypto/bcrypt sendiri) atau JWT manual (jsonwebtoken).",
      "Dilarang membuat tabel sessions/tokens rakitan sendiri di luar skema resmi Better Auth.",
      "Dilarang mengganti ke next-auth, authjs, atau lucia tanpa izin eksplisit user.",
    ],
  };
}
