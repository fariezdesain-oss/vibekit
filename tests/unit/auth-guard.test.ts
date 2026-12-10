import { describe, expect, it } from "vitest";
import { getAppRedirectPath, sanitizePostLoginRedirect } from "@/lib/auth-guard";

describe("App route auth guard", () => {
  it("redirects unauthenticated user on /app and /designkit to /login with next param", () => {
    expect(getAppRedirectPath(false, "/app")).toBe("/login?next=%2Fapp");
    expect(getAppRedirectPath(false, "/app/p/123/questions")).toBe(
      "/login?next=%2Fapp%2Fp%2F123%2Fquestions",
    );
    expect(getAppRedirectPath(false, "/designkit/p/123")).toBe(
      "/login?next=%2Fdesignkit%2Fp%2F123",
    );
  });

  it("allows authenticated user on /app without redirect", () => {
    expect(getAppRedirectPath(true, "/app")).toBeNull();
    expect(getAppRedirectPath(true, "/app/connect")).toBeNull();
  });

  it("ignores non-/app paths", () => {
    expect(getAppRedirectPath(false, "/")).toBeNull();
    expect(getAppRedirectPath(false, "/login")).toBeNull();
    expect(getAppRedirectPath(false, "/application")).toBeNull();
    expect(getAppRedirectPath(false, "/designkit-docs")).toBeNull();
  });

  it("preserves query string on protected route redirects", () => {
    expect(
      getAppRedirectPath(false, "/designkit/connect?projectId=123"),
    ).toBe("/login?next=%2Fdesignkit%2Fconnect%3FprojectId%3D123");
  });

  it("preserves valid /app and /designkit post-login redirects while blocking open redirects", () => {
    expect(sanitizePostLoginRedirect("/app")).toBe("/app");
    expect(sanitizePostLoginRedirect("/app/p/123/tasks")).toBe("/app/p/123/tasks");
    expect(sanitizePostLoginRedirect("/app?tab=recent")).toBe("/app?tab=recent");
    expect(sanitizePostLoginRedirect("/designkit")).toBe("/designkit");
    expect(sanitizePostLoginRedirect("/designkit/p/123")).toBe("/designkit/p/123");
    expect(sanitizePostLoginRedirect("/designkit/connect?projectId=123")).toBe(
      "/designkit/connect?projectId=123",
    );
    expect(sanitizePostLoginRedirect("/oauth/authorize")).toBe(
      "/oauth/authorize",
    );
    expect(
      sanitizePostLoginRedirect("/oauth/authorize?client_id=abc&state=xyz"),
    ).toBe("/oauth/authorize?client_id=abc&state=xyz");

    expect(sanitizePostLoginRedirect("//evil.com")).toBe("/app");
    expect(sanitizePostLoginRedirect("//evil.com/oauth/authorize")).toBe("/app");
    expect(sanitizePostLoginRedirect("/oauth/authorize/extra")).toBe("/app");
    expect(sanitizePostLoginRedirect("/oauth/authorize\\foo")).toBe("/app");
    expect(sanitizePostLoginRedirect("/oauth/authorize\r\n")).toBe("/app");
    expect(sanitizePostLoginRedirect("https://evil.com")).toBe("/app");
    expect(sanitizePostLoginRedirect("/app\\evil")).toBe("/app");
    expect(sanitizePostLoginRedirect("/application")).toBe("/app");
    expect(sanitizePostLoginRedirect("/designkit-evil")).toBe("/app");
    expect(sanitizePostLoginRedirect("/app\n/evil")).toBe("/app");
    expect(sanitizePostLoginRedirect("")).toBe("/app");
    expect(sanitizePostLoginRedirect(undefined)).toBe("/app");
    expect(sanitizePostLoginRedirect(null)).toBe("/app");
  });
});

