import { describe, expect, it } from "vitest";
import { resolveConnectAppOrigin } from "@/lib/mcp-harness-guides";

describe("resolveConnectAppOrigin", () => {
  it("prioritizes non-empty env URLs over request headers and trims trailing slashes", () => {
    expect(
      resolveConnectAppOrigin({
        envAppUrl: " https://vibekit.vercel.app/// ",
        envAuthUrl: "https://auth.example.com",
        requestHost: "localhost:3000",
        requestProto: "http",
      }),
    ).toBe("https://vibekit.vercel.app");
  });

  it("ignores whitespace-only env values and falls back to forwarded proto + host", () => {
    expect(
      resolveConnectAppOrigin({
        envAppUrl: "   ",
        envAuthUrl: "",
        requestHost: "vibekit-preview.vercel.app",
        requestProto: "https, http",
      }),
    ).toBe("https://vibekit-preview.vercel.app");
  });

  it("falls back to http://localhost:3000 when env and host are missing", () => {
    expect(resolveConnectAppOrigin({})).toBe("http://localhost:3000");
  });
});

