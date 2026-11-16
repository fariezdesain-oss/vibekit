import { describe, expect, it } from "vitest";
import { getAppRedirectPath } from "@/lib/auth-guard";

describe("App route auth guard", () => {
  it("redirects unauthenticated user on /app to /login with next param", () => {
    expect(getAppRedirectPath(false, "/app")).toBe("/login?next=%2Fapp");
    expect(getAppRedirectPath(false, "/app/p/123/questions")).toBe(
      "/login?next=%2Fapp%2Fp%2F123%2Fquestions",
    );
  });

  it("allows authenticated user on /app without redirect", () => {
    expect(getAppRedirectPath(true, "/app")).toBeNull();
    expect(getAppRedirectPath(true, "/app/connect")).toBeNull();
  });

  it("ignores non-/app paths", () => {
    expect(getAppRedirectPath(false, "/")).toBeNull();
    expect(getAppRedirectPath(false, "/login")).toBeNull();
  });
});

