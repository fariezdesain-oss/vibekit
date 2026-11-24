import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: vi.fn(),
    refresh: vi.fn(),
  }),
}));

vi.mock("@/lib/auth-client", () => ({
  authClient: {
    signIn: { email: vi.fn() },
    signUp: { email: vi.fn() },
  },
}));

import { LoginForm } from "@/components/auth/LoginForm";
import { RegisterForm } from "@/components/auth/RegisterForm";
import { OAuthConsentClient } from "@/components/oauth/OAuthConsentClient";
import { PasswordInput } from "@/components/ui/password-input";

describe("PasswordInput and auth form password toggle", () => {
  it("renders accessible masked input with 44px mobile tap target toggle button", () => {
    const html = renderToStaticMarkup(
      createElement(PasswordInput, {
        id: "pw-test",
        autoComplete: "current-password",
        placeholder: "Minimal 8 karakter",
      }),
    );

    expect(html).toContain('id="pw-test"');
    expect(html).toContain('type="password"');
    expect(html).toContain('type="button"');
    expect(html).toContain('aria-label="Tampilkan kata sandi"');
    expect(html).toContain('aria-pressed="false"');
    expect(html).toContain('aria-controls="pw-test"');
    expect(html).toContain("h-11");
    expect(html).toContain("w-11");
    expect(html).toContain("pr-12");
  });

  it("includes password visibility toggle in LoginForm, RegisterForm, and OAuthConsentClient", () => {
    const loginHtml = renderToStaticMarkup(
      createElement(LoginForm, { nextUrl: "/app" }),
    );
    const registerHtml = renderToStaticMarkup(createElement(RegisterForm));
    const oauthHtml = renderToStaticMarkup(
      createElement(OAuthConsentClient, {
        isAuthenticated: false,
        userEmail: null,
        clientId: "client-1",
        clientName: "Claude Code",
        redirectUri: "http://127.0.0.1:4321/cb",
        redirectOrigin: "http://127.0.0.1:4321",
        codeChallenge: "challenge",
        consentToken: "tok",
        state: "state-1",
        resource: "https://example.com/api/oauth/mcp",
        scopes: ["vibekit"],
      }),
    );

    for (const html of [loginHtml, registerHtml, oauthHtml]) {
      expect(html).toContain('type="password"');
      expect(html).toContain('aria-label="Tampilkan kata sandi"');
      expect(html).toContain('aria-pressed="false"');
    }
  });
});
