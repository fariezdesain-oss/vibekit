import type { Metadata, Viewport } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import { MobileBottomNav } from "@/components/layout/MobileBottomNav";
import { ThemeScript } from "@/components/layout/ThemeScript";
import { NavigationProgressProvider } from "@/components/navigation/NavigationProgressProvider";
import { PwaRegistrar } from "@/components/pwa/PwaRegistrar";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains-mono",
  subsets: ["latin"],
});

export const viewport: Viewport = {
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f6f8fc" },
    { media: "(prefers-color-scheme: dark)", color: "#0b1020" },
  ],
};

export const metadata: Metadata = {
  applicationName: "VibeKit",
  title: "VibeKit - Dari Ide ke Kode Terstruktur Bersama AI Agent",
  description:
    "Platform pemandu vibecoding untuk pemula: ubah ide aplikasi menjadi pertanyaan klarifikasi, peta fitur, PRD, dan daftar task siap dikerjakan agent via MCP.",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "VibeKit",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="id"
      className={`${inter.variable} ${jetbrainsMono.variable} dark h-full antialiased`}
      suppressHydrationWarning
    >
      <body className="min-h-full bg-background text-foreground font-sans flex flex-col">
        <ThemeScript />
        <NavigationProgressProvider />
        <PwaRegistrar />
        {children}
        <MobileBottomNav />
      </body>
    </html>
  );
}
