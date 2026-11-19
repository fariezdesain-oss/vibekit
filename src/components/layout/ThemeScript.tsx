"use client";

import { useServerInsertedHTML } from "next/navigation";
import { useLayoutEffect, useRef } from "react";

export const THEME_STORAGE_KEY = "vibekit-theme";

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
      } else if (saved === "dark") {
        document.documentElement.classList.add("dark");
      }
    } catch {
      // ignore storage errors in restricted contexts
    }
  }, []);

  return null;
}
