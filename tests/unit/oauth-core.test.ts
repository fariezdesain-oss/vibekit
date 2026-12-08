import { describe, expect, it } from "vitest";
import {
  buildOAuthWwwAuthenticateHeader,
  computePkceS256Challenge,
  generateOAuthSecret,
  isOAuthResourceAllowedForEndpoint,
  isValidCimdClientId,
  isValidOAuthRedirectUri,
  OAUTH_ACCESS_PREFIX,
  OAUTH_CODE_PREFIX,
  OAUTH_REFRESH_PREFIX,
  parseHttpBasicCredentials,
  resolveCanonicalOrigin,
  resolveRequestedOAuthScopes,
  verifyOAuthHash,
  verifyPkceS256,
} from "@/core/oauth";

describe("MCP OAuth 2.1 core domain", () => {
  it("generates prefixed secrets and verifies PKCE S256 strictly", () => {
    const code = generateOAuthSecret(OAUTH_CODE_PREFIX);
    const access = generateOAuthSecret(OAUTH_ACCESS_PREFIX);
    const refresh = generateOAuthSecret(OAUTH_REFRESH_PREFIX);

    expect(code.plaintext.startsWith("vkc_")).toBe(true);
    expect(access.plaintext.startsWith("vko_")).toBe(true);
    expect(refresh.plaintext.startsWith("vkr_")).toBe(true);
    expect(verifyOAuthHash(access.plaintext, access.hash)).toBe(true);
    expect(verifyOAuthHash("vko_wrong", access.hash)).toBe(false);

    const verifier = "dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk-test123";
    const challenge = computePkceS256Challenge(verifier);
    expect(verifyPkceS256(verifier, challenge)).toBe(true);
    expect(verifyPkceS256(`${verifier}x`, challenge)).toBe(false);
    expect(verifyPkceS256("too-short", challenge)).toBe(false);
  });

  it("validates official Claude & ChatGPT redirect URIs and blocks unsafe targets", () => {
    expect(
      isValidOAuthRedirectUri("https://claude.ai/api/mcp/auth_callback"),
    ).toBe(true);
    expect(
      isValidOAuthRedirectUri(
        "https://chatgpt.com/connector_platform_oauth_redirect",
      ),
    ).toBe(true);
    expect(
      isValidOAuthRedirectUri("https://chatgpt.com/connector/oauth/cb_123"),
    ).toBe(true);
    expect(isValidOAuthRedirectUri("http://127.0.0.1:8787/callback")).toBe(true);
    expect(isValidOAuthRedirectUri("http://localhost:3334/oauth/callback")).toBe(
      true,
    );

    expect(isValidOAuthRedirectUri("http://evil.example.com/callback")).toBe(
      false,
    );
    expect(isValidOAuthRedirectUri("https://claude.ai/*")).toBe(false);
    expect(
      isValidOAuthRedirectUri("https://claude.ai/api/mcp/auth_callback#frag"),
    ).toBe(false);
    expect(isValidOAuthRedirectUri("javascript:alert(1)")).toBe(false);
  });

  it("validates CIMD client_id URLs against SSRF targets", () => {
    expect(
      isValidCimdClientId("https://claude.ai/oauth/client-metadata.json"),
    ).toBe(true);
    expect(
      isValidCimdClientId("https://chatgpt.com/.well-known/oauth-client.json"),
    ).toBe(true);

    expect(isValidCimdClientId("http://claude.ai/client.json")).toBe(false);
    expect(isValidCimdClientId("https://localhost/client.json")).toBe(false);
    expect(isValidCimdClientId("https://127.0.0.1/client.json")).toBe(false);
    expect(isValidCimdClientId("https://169.254.169.254/latest/meta-data")).toBe(
      false,
    );
    expect(isValidCimdClientId("https://10.0.0.5/client.json")).toBe(false);
    expect(isValidCimdClientId("https://8.8.8.8/meta.json")).toBe(false);
    expect(isValidCimdClientId("https://internal.local/client.json")).toBe(
      false,
    );
    expect(isValidCimdClientId("https://claude.ai/")).toBe(false);
  });

  it("resolves forwarded origins, RFC 8707 resources, default scopes, and Basic headers", () => {
    const req = new Request("http://localhost:3000/.well-known/oauth-authorization-server", {
      headers: {
        "x-forwarded-proto": "https",
        "x-forwarded-host": "demo-tunnel.trycloudflare.com",
      },
    });
    expect(resolveCanonicalOrigin(req)).toBe(
      "https://demo-tunnel.trycloudflare.com",
    );

    expect(
      resolveRequestedOAuthScopes({
        rawScope: "claudeai",
        resource: "https://demo-tunnel.trycloudflare.com/api/oauth/all/mcp",
      }),
    ).toEqual(["vibekit", "designkit", "offline_access"]);

    expect(
      resolveRequestedOAuthScopes({
        rawScope: "",
        resource: "https://demo-tunnel.trycloudflare.com/api/oauth/designkit/mcp",
      }),
    ).toEqual(["designkit", "offline_access"]);

    expect(
      isOAuthResourceAllowedForEndpoint({
        tokenResource: "https://demo-tunnel.trycloudflare.com/api/oauth/mcp/",
        expectedResourceUrl: "https://demo-tunnel.trycloudflare.com/api/oauth/mcp",
      }),
    ).toBe(true);
    expect(
      isOAuthResourceAllowedForEndpoint({
        tokenResource: "https://demo-tunnel.trycloudflare.com/api/oauth/designkit/mcp",
        expectedResourceUrl: "https://demo-tunnel.trycloudflare.com/api/oauth/mcp",
      }),
    ).toBe(false);

    expect(
      buildOAuthWwwAuthenticateHeader({
        resourceMetadataUrl:
          "https://demo.example.com/.well-known/oauth-protected-resource/api/oauth/mcp",
      }),
    ).toBe(
      'Bearer resource_metadata="https://demo.example.com/.well-known/oauth-protected-resource/api/oauth/mcp"',
    );

    const basicHeader = `Basic ${Buffer.from("vkcl_123:vkcl_secret%2B1").toString("base64")}`;
    expect(parseHttpBasicCredentials(basicHeader)).toEqual({
      clientId: "vkcl_123",
      clientSecret: "vkcl_secret+1",
    });
  });

  it("handles HTTPS loopback URIs, userinfo in resources, grantTypes-filtered offline_access, and Basic prefix checks", async () => {
    const {
      hasHttpBasicAuthorization,
      isValidOAuthRedirectUri,
      matchesRegisteredOAuthRedirectUri,
      normalizeOAuthResourceUri,
      resolveRequestedOAuthScopes,
    } = await import("@/core/oauth");

    expect(isValidOAuthRedirectUri("https://localhost:3000/callback")).toBe(true);
    expect(isValidOAuthRedirectUri("https://127.0.0.1:8443/cb")).toBe(true);
    expect(
      matchesRegisteredOAuthRedirectUri("http://127.0.0.1:54321/callback", [
        "http://127.0.0.1/callback",
      ]),
    ).toBe(true);
    expect(
      matchesRegisteredOAuthRedirectUri("http://localhost:9999/cb", [
        "http://localhost:3000/cb",
      ]),
    ).toBe(true);
    expect(
      matchesRegisteredOAuthRedirectUri("http://127.0.0.1:54321/other", [
        "http://127.0.0.1/callback",
      ]),
    ).toBe(false);
    expect(
      matchesRegisteredOAuthRedirectUri("https://claude.ai:8443/cb", [
        "https://claude.ai/cb",
      ]),
    ).toBe(false);
    expect(
      normalizeOAuthResourceUri("https://user:pass@vibekit.app/api/oauth/mcp"),
    ).toBeNull();
    expect(
      resolveRequestedOAuthScopes({
        rawScope: "vibekit offline_access",
        grantTypes: ["authorization_code"],
      }),
    ).toEqual(["vibekit"]);
    expect(
      resolveRequestedOAuthScopes({
        rawScope: "vibekit",
        grantTypes: ["authorization_code", "refresh_token"],
      }),
    ).toEqual(["vibekit"]);
    expect(hasHttpBasicAuthorization("Basic invalid!!!")).toBe(true);
    expect(hasHttpBasicAuthorization("Bearer vko_123")).toBe(false);
  });
});
