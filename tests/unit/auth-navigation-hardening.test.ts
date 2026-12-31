import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = process.cwd();

function readSrc(relPath: string): string {
  return readFileSync(path.join(ROOT, relPath), "utf8");
}

describe("Auth full-document navigation hardening (Desktop, Mobile, PWA)", () => {
  it("uses window.location.replace instead of router.push for login, register, logout, and delete flows", () => {
    const loginForm = readSrc("src/components/auth/LoginForm.tsx");
    expect(loginForm).toContain("window.location.replace(safeNext)");
    expect(loginForm).not.toContain("router.push(");

    const registerForm = readSrc("src/components/auth/RegisterForm.tsx");
    expect(registerForm).toContain("window.location.replace(safeNext)");
    expect(registerForm).not.toContain("router.push(");

    const settingsPanel = readSrc("src/components/auth/SettingsPanel.tsx");
    expect(settingsPanel).toContain('window.location.replace("/login")');
    expect(settingsPanel).toContain('window.location.replace("/")');
    expect(settingsPanel).not.toContain("router.push(");
  });

  it("reloads the full document after inline OAuth consent sign-in", () => {
    const consentClient = readSrc("src/components/oauth/OAuthConsentClient.tsx");
    expect(consentClient).toContain("window.location.reload()");
    expect(consentClient).not.toContain("router.refresh()");
  });

  it("always verifies live DB session (disableCookieCache: true) on /login and /register pages", () => {
    const loginPage = readSrc("src/app/(auth)/login/page.tsx");
    expect(loginPage).toContain("getOptionalSession({ disableCookieCache: true })");
    expect(loginPage).not.toContain('if (reason !== "session_expired")');

    const registerPage = readSrc("src/app/(auth)/register/page.tsx");
    expect(registerPage).toContain("getOptionalSession({ disableCookieCache: true })");
    expect(registerPage).toContain("redirect(safeNext)");
  });
});
