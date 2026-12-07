import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "VibeKit - Dari Ide ke Kode Terstruktur",
    short_name: "VibeKit",
    description:
      "Platform pemandu vibecoding untuk mengubah ide aplikasi menjadi struktur fitur, PRD, desain UI, dan daftar task siap dikerjakan agent via MCP.",
    start_url: "/app",
    scope: "/",
    display: "standalone",
    lang: "id",
    background_color: "#0b1020",
    theme_color: "#0b1020",
    icons: [
      {
        src: "/pwa/icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/pwa/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/pwa/icon-maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
