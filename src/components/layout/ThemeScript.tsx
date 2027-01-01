"use client";

import { useServerInsertedHTML } from "next/navigation";
import { useLayoutEffect, useRef } from "react";

export const THEME_STORAGE_KEY = "vibekit-theme";

const THEME_COLOR_DARK = "#0b1020";
const THEME_COLOR_LIGHT = "#f6f8fc";

export function syncThemeColorMeta(isDark: boolean): void {
  if (typeof document === "undefined") return;
  const color = isDark ? THEME_COLOR_DARK : THEME_COLOR_LIGHT;
  const metas = document.querySelectorAll('meta[name="theme-color"]');
  if (metas.length === 0) {
    const meta = document.createElement("meta");
    meta.name = "theme-color";
    meta.content = color;
    document.head.appendChild(meta);
    return;
  }
  metas.forEach((el) => {
    el.removeAttribute("media");
    el.setAttribute("content", color);
  });
}

export const THEME_INIT_SCRIPT =
  "try{var t=localStorage.getItem('vibekit-theme');if(t==='light'){document.documentElement.classList.remove('dark')}else if(t==='dark'){document.documentElement.classList.add('dark')}}catch(e){}";

export function ThemeScript() {
  const insertedRef = useRef(false);

  useServerInsertedHTML(() => {
    if (insertedRef.current) {
      return null;
    }
    insertedRef.current = true;
    return (
      <script
        id="vibekit-theme-init"
        dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }}
      />
    );
  });

  useLayoutEffect(() => {
    try {
      const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
      if (saved === "light") {
        document.documentElement.classList.remove("dark");
        syncThemeColorMeta(false);
      } else if (saved === "dark") {
        document.documentElement.classList.add("dark");
        syncThemeColorMeta(true);
      }
    } catch {
      // ignore storage errors in restricted contexts
    }
  }, []);

  return null;
}
