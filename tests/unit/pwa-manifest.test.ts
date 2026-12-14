import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import manifest from "@/app/manifest";
import {
  hasAuthenticatedSessionPayload,
  isStandalonePwaMode,
} from "@/components/pwa/PwaAuthRedirect";

const ROOT = process.cwd();

describe("VibeKit PWA manifest, icons, and service worker", () => {
  it("exports valid standalone manifest metadata and Monogram VK icon definitions", () => {
    const data = manifest();
    expect(data.short_name).toBe("VibeKit");
    expect(data.display).toBe("standalone");
    expect(data.start_url).toBe("/");
    expect(data.scope).toBe("/");
    expect(data.icons).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          src: "/pwa/icon-192.png",
          sizes: "192x192",
          type: "image/png",
          purpose: "any",
        }),
        expect.objectContaining({
          src: "/pwa/icon-512.png",
          sizes: "512x512",
          type: "image/png",
          purpose: "any",
        }),
        expect.objectContaining({
          src: "/pwa/icon-maskable-512.png",
          sizes: "512x512",
          type: "image/png",
          purpose: "maskable",
        }),
      ]),
    );
  });

  it("includes generated PNG icons, apple-icon, offline.html, and sw.js bypassing sensitive API/OAuth routes", () => {
    for (const rel of [
      "public/pwa/icon-192.png",
      "public/pwa/icon-512.png",
      "public/pwa/icon-maskable-512.png",
      "src/app/apple-icon.png",
    ]) {
      const buf = fs.readFileSync(path.join(ROOT, rel));
      expect(buf.subarray(0, 4).toString("hex")).toBe("89504e47");
    }

    const offlineHtml = fs.readFileSync(
      path.join(ROOT, "public/offline.html"),
      "utf8",
    );
    expect(offlineHtml).toContain("Koneksi internet terputus");
    expect(offlineHtml).not.toContain("—");

    const swJs = fs.readFileSync(path.join(ROOT, "public/sw.js"), "utf8");
    expect(swJs).toContain("/api/");
    expect(swJs).toContain("/oauth/");
    expect(swJs).toContain("/.well-known/");
    expect(swJs).toContain("/offline.html");
  });

  it("detects standalone PWA mode and valid authenticated session payloads for auto-redirect", () => {
    expect(
      isStandalonePwaMode({
        matchMedia: () => ({ matches: false }),
        navigator: { standalone: false },
      }),
    ).toBe(false);
    expect(
      isStandalonePwaMode({
        matchMedia: (q) => ({ matches: q === "(display-mode: standalone)" }),
        navigator: {},
      }),
    ).toBe(true);
    expect(
      isStandalonePwaMode({
        matchMedia: () => ({ matches: false }),
        navigator: { standalone: true },
      }),
    ).toBe(true);

    expect(hasAuthenticatedSessionPayload({ user: { id: "u-1" } })).toBe(true);
    expect(hasAuthenticatedSessionPayload(null)).toBe(false);
    expect(hasAuthenticatedSessionPayload({ user: null })).toBe(false);
    expect(hasAuthenticatedSessionPayload({ user: { id: "" } })).toBe(false);
  });
});
