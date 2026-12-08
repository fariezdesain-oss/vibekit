import { describe, expect, it } from "vitest";
import {
  BETTER_AUTH_GUIDE_URI,
  renderBetterAuthBlueprintMarkdown,
} from "@/core/auth-blueprint";
import {
  buildTaskAuthContract,
  detectProjectAuthPolicy,
  inspectPrdAuthCompliance,
  isAuthRelatedTask,
} from "@/core/auth-policy";
import { resolveProjectAuthPolicyTx } from "@/db/repositories/auth-policy-repo";
import type { DbTransaction } from "@/db/client";

describe("Auto-Better-Auth domain policy & blueprint", () => {
  it("detects Indonesian & English login/register signals while avoiding common false positives", () => {
    const nonAuth = detectProjectAuthPolicy({
      idea: "Aplikasi kasir offline untuk mencatat daftar produk, barang masuk, dan stok keluar harian",
      answers: ["Tidak perlu akun pengguna, langsung pakai kasir"],
      templateSlug: "nextjs-local-sqlite",
    });
    expect(nonAuth.requiresAuth).toBe(false);
    expect(nonAuth.enforced).toBe(false);
    expect(nonAuth.provider).toBe("none");

    const idAuth = detectProjectAuthPolicy({
      idea: "Aplikasi portal anggota dengan fitur daftar akun, login admin, dan reset password",
      templateSlug: "nextjs-fullstack",
    });
    expect(idAuth.requiresAuth).toBe(true);
    expect(idAuth.enforced).toBe(true);
    expect(idAuth.provider).toBe("better-auth");
    expect(idAuth.adapterHint?.database).toContain("PostgreSQL");

    const enAuthFromFeature = detectProjectAuthPolicy({
      idea: "Project task tracker",
      features: [
        {
          key: "authentication",
          title: "User Sign Up & Sign In",
          description: "Allows users to register and manage sessions.",
        },
      ],
      templateSlug: "monorepo-web-mobile-pg",
      platforms: ["web", "mobile"],
    });
    expect(enAuthFromFeature.enforced).toBe(true);
    expect(enAuthFromFeature.adapterHint?.packages).toContain("@better-auth/expo");
  });

  it("respects explicit third-party auth provider overrides in idea or answers", () => {
    const clerkProject = detectProjectAuthPolicy({
      idea: "Aplikasi SaaS manajemen proyek dengan register dan login",
      answers: ["Autentikasi wajib pakai Clerk saja untuk organisasi B2B"],
      templateSlug: "nextjs-fullstack",
    });
    expect(clerkProject.requiresAuth).toBe(true);
    expect(clerkProject.enforced).toBe(false);
    expect(clerkProject.provider).toBe("explicit_override");
    expect(clerkProject.explicitProviderName).toBe("Clerk");

    const supabaseOverride = detectProjectAuthPolicy({
      idea: "Aplikasi mobile kasir dengan login menggunakan Supabase Auth",
      templateSlug: "expo-supabase",
    });
    expect(supabaseOverride.enforced).toBe(false);
    expect(supabaseOverride.provider).toBe("explicit_override");
    expect(supabaseOverride.explicitProviderName).toBe("Supabase Auth");
  });

  it("handles the 18-template compatibility matrix accurately (JS/TS, Supabase default, Non-JS/Offline)", () => {
    const sqliteNext = detectProjectAuthPolicy({
      idea: "Aplikasi inventaris dengan login kasir",
      templateSlug: "nextjs-local-sqlite",
    });
    expect(sqliteNext.enforced).toBe(true);
    expect(sqliteNext.adapterHint?.database).toContain("SQLite");

    const expoMobile = detectProjectAuthPolicy({
      idea: "Aplikasi kurir dengan register dan login",
      templateSlug: "expo-mobile",
      platforms: ["mobile"],
    });
    expect(expoMobile.enforced).toBe(true);
    expect(expoMobile.adapterHint?.packages).toEqual([
      "better-auth",
      "@better-auth/expo",
    ]);

    const supabaseDefault = detectProjectAuthPolicy({
      idea: "Aplikasi desktop kasir dengan login kasir",
      templateSlug: "electron-supabase",
    });
    expect(supabaseDefault.enforced).toBe(true);
    expect(supabaseDefault.advisoryNote).toContain("Supabase Auth");

    for (const slug of [
      "flutter-desktop-sqlite",
      "flutter-mobile-sqlite",
      "vite-pwa-indexeddb",
      "tauri-react-sqlite",
      "expo-sqlite",
    ]) {
      const res = detectProjectAuthPolicy({
        idea: "Aplikasi catatan dengan login dan registrasi akun",
        templateSlug: slug,
      });
      expect(res.requiresAuth).toBe(true);
      expect(res.enforced).toBe(false);
      expect(res.provider).toBe("non_js_or_offline_only");
      expect(res.advisoryNote).toContain(slug);
    }
  });

  it("inspectPrdAuthCompliance warns on missing Better Auth or conflicting manual auth libraries", () => {
    const policy = detectProjectAuthPolicy({
      idea: "Portal pelanggan dengan register dan login",
      templateSlug: "nextjs-fullstack",
    });

    const missingTechStack = inspectPrdAuthCompliance(
      "tech_stack",
      "## Tech Stack\n- Next.js 16\n- Drizzle ORM + PostgreSQL\n- jsonwebtoken + custom JWT",
      policy,
      "id",
    );
    expect(missingTechStack.checked).toBe(true);
    expect(missingTechStack.compliant).toBe(false);
    expect(missingTechStack.warnings.length).toBeGreaterThanOrEqual(2);

    const validTechStack = inspectPrdAuthCompliance(
      "tech_stack",
      "## Tech Stack\n- Next.js 16\n- Better Auth (`better-auth`) + Drizzle Adapter PostgreSQL",
      policy,
      "id",
    );
    expect(validTechStack.compliant).toBe(true);
    expect(validTechStack.warnings).toEqual([]);

    const missingSchema = inspectPrdAuthCompliance(
      "database_schema",
      "## Database Schema\n- products\n- orders",
      policy,
      "en",
    );
    expect(missingSchema.compliant).toBe(false);

    const validSchema = inspectPrdAuthCompliance(
      "database_schema",
      "## Database Schema\n- user\n- session\n- account\n- verification",
      policy,
      "en",
    );
    expect(validSchema.compliant).toBe(true);

    const overviewIgnored = inspectPrdAuthCompliance(
      "overview",
      "# Ringkasan Aplikasi",
      policy,
      "id",
    );
    expect(overviewIgnored.checked).toBe(false);
    expect(overviewIgnored.warnings).toEqual([]);
  });

  it("identifies auth-related tasks, builds TaskAuthContract, and renders Better Auth blueprint", () => {
    expect(
      isAuthRelatedTask({
        featureKey: "_foundation",
        title: "Inisialisasi proyek",
      }),
    ).toBe(true);
    expect(
      isAuthRelatedTask({
        featureKey: "kasir",
        title: "Halaman login dan register kasir",
      }),
    ).toBe(true);
    expect(
      isAuthRelatedTask({
        featureKey: "onboarding",
        title: "Implementasi layar sign-in dan sign-up pengguna",
      }),
    ).toBe(true);
    expect(
      isAuthRelatedTask({
        featureKey: "session",
        title: "Tambah tombol log-in dengan magic link",
      }),
    ).toBe(true);
    expect(
      isAuthRelatedTask({
        featureKey: "laporan",
        title: "Ekspor laporan penjualan CSV",
        description: "Unduh laporan harian dalam format CSV",
      }),
    ).toBe(false);

    const policy = detectProjectAuthPolicy({
      idea: "Aplikasi web dengan login",
      templateSlug: "nextjs-fullstack",
    });
    const contract = buildTaskAuthContract(policy);
    expect(contract).toMatchObject({
      provider: "better-auth",
      guide_resource_uri: BETTER_AUTH_GUIDE_URI,
      packages: ["better-auth"],
      required_env: ["BETTER_AUTH_SECRET", "BETTER_AUTH_URL"],
    });

    const markdown = renderBetterAuthBlueprintMarkdown();
    expect(markdown).toContain("better-auth");
    expect(markdown).toContain("npx auth@latest generate");
    expect(markdown).toContain("/api/auth/[...all]");
    expect(markdown).toContain("DILARANG");
  });

  it("propagates SQL errors in resolveProjectAuthPolicyTx instead of swallowing them on an active transaction", async () => {
    const failingTx = {
      select: () => ({
        from: () => ({
          innerJoin: () => ({
            where: async () => {
              throw new Error("statement_timeout");
            },
          }),
          where: async () => [],
        }),
      }),
    } as unknown as DbTransaction;

    await expect(
      resolveProjectAuthPolicyTx(failingTx, {
        id: "proj-1",
        idea: "Portal login",
        templateSlug: "nextjs-fullstack",
        platforms: ["web"],
        storageMode: "non_local",
      }),
    ).rejects.toThrow("statement_timeout");
  });
});
