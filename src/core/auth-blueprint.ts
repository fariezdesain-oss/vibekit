export const BETTER_AUTH_GUIDE_URI = "vibekit://guides/better-auth";
export const BETTER_AUTH_DOCS_URL = "https://better-auth.com/";

/**
 * Renders the canonical Better Auth implementation blueprint served via MCP
 * resource (`vibekit://guides/better-auth`) for user projects that require login/register.
 */
export function renderBetterAuthBlueprintMarkdown(): string {
  return `# Blueprint Implementasi Resmi Better Auth (https://better-auth.com/)

Gunakan panduan ini untuk setiap proyek VibeKit yang membutuhkan autentikasi (register, login, sesi, maupun pembagian peran).

## 1. Instalasi Paket Resmi
- Web / API / Desktop TS:
  \`pnpm add better-auth\` (atau \`npm install better-auth\`)
- Jika proyek mencakup aplikasi mobile **Expo (React Native)**:
  \`pnpm add better-auth @better-auth/expo\`

## 2. Variabel Environment Wajib (Jangan Hardcode Secret)
- \`BETTER_AUTH_SECRET\` (acak minimal 32 karakter; isi di \`.env.local\` / env server, jangan pernah commit rahasia ke Git)
- \`BETTER_AUTH_URL\` (mis. \`http://localhost:3000\` saat pengembangan lokal atau URL produksi)

## 3. Konfigurasi Server (\`src/lib/auth.ts\`)
- Gunakan adapter database resmi sesuai stack proyek:
  - **PostgreSQL + Drizzle ORM**:
    \`\`\`ts
    import { betterAuth } from "better-auth";
    import { drizzleAdapter } from "better-auth/adapters/drizzle";
    import { db } from "./db";

    export const auth = betterAuth({
      database: drizzleAdapter(db, { provider: "pg" }),
      emailAndPassword: { enabled: true },
    });
    \`\`\`
  - **SQLite Lokal + Drizzle ORM (\`better-sqlite3\` / \`libsql\`)**:
    Ganti \`provider: "sqlite"\` pada \`drizzleAdapter(db, { provider: "sqlite" })\` atau gunakan koneksi SQLite resmi.
  - Jika memakai **Next.js App Router** dengan cookie session, tambahkan plugin \`nextCookies()\` dari \`better-auth/next-js\` sebagai plugin terakhir.
  - Jika memakai **Expo Mobile**, tambahkan plugin \`expo()\` dari \`@better-auth/expo\` di \`plugins\`.

## 4. Mount Route Handler (\`/api/auth/[...all]\`)
- **Next.js App Router** (\`src/app/api/auth/[...all]/route.ts\`):
  \`\`\`ts
  import { toNextJsHandler } from "better-auth/next-js";
  import { auth } from "@/lib/auth";
  export const { GET, POST } = toNextJsHandler(auth);
  \`\`\`
- **Hono**:
  \`\`\`ts
  app.on(["POST", "GET"], "/api/auth/*", (c) => auth.handler(c.req.raw));
  \`\`\`
- **Express**:
  \`\`\`ts
  import { toNodeHandler } from "better-auth/node";
  app.all("/api/auth/*splat", toNodeHandler(auth));
  \`\`\`
- **TanStack Start / Astro / SvelteKit**: mount \`auth.handler(request)\` pada catch-all route \`/api/auth/[...all]\`.

## 5. Klien & Skema Database Resmi
- Hasilkan atau sinkronkan skema tabel inti Better Auth (\`user\`, \`session\`, \`account\`, \`verification\`) via CLI resmi:
  \`npx auth@latest generate\` lalu jalankan migrasi database proyek.
- Inisialisasi klien UI (\`src/lib/auth-client.ts\`):
  - Web React/Next.js: \`import { createAuthClient } from "better-auth/react"; export const authClient = createAuthClient();\`
  - Vanilla/Non-React TS: \`import { createAuthClient } from "better-auth/client";\`
  - Expo Mobile: gunakan \`expoClient\` dari \`@better-auth/expo/client\` dengan \`expo-secure-store\`.

## 6. Proteksi Rute & Sesi Server-Side
- Verifikasi sesi di server route/middleware menggunakan \`await auth.api.getSession({ headers: request.headers })\`.
- Jangan mempercayai flag \`user_id\` atau role dari body/query request klien; selalu baca identitas pengguna dari objek sesi server Better Auth.

## 7. Larangan Keras (Anti-Slop Auth)
- **DILARANG** menulis hashing password rakitan sendiri (\`crypto\`/\`bcrypt\` manual), penandatanganan JWT manual (\`jsonwebtoken\`), atau tabel \`sessions\`/\`tokens\` kustom.
- **DILARANG** mengganti stack ke \`next-auth\`, \`authjs\`, atau \`lucia\` selama kontrak Better Auth aktif.
`;
}
