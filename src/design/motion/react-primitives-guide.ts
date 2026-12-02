export const REQUIRED_MOTION_PRIMITIVES = [
  "MotionProvider",
  "SplitWordsHeading",
  "RevealCard",
  "RevealSection",
] as const;

export type RequiredMotionPrimitive =
  (typeof REQUIRED_MOTION_PRIMITIVES)[number];

export const MOTION_REACT_BLUEPRINT_MD = `
## Blueprint Primitif Motion React / Next.js App Router (StrictMode-Safe)

Berlaku seragam untuk **Mode Gaya Bebas (\`custom\`)** maupun **6 Gaya Resmi** (khusus platform web). Pasang 4 primitif berikut di \`src/components/motion/\` pada task fondasi dan gunakan di seluruh halaman & komponen UI:

1. **\`MotionProvider\`** (\`"use client"\`) — Inisialisasi \`Lenis\` saat \`lenis.enabled\` aktif, sinkronkan ke \`ScrollTrigger.update\` dan \`gsap.ticker\`, panggil \`ScrollTrigger.refresh()\` tiap \`usePathname()\` berubah, serta matikan smooth scroll ketika \`prefers-reduced-motion: reduce\`.
2. **\`SplitWordsHeading\`** (\`"use client"\`) — Memecah kata judul berbasis React render (\`<span className="inline-block overflow-hidden">...</span>\`) + mempertahankan \`aria-label\` utuh, lalu menganimasikan kata memakai \`gsap.registerPlugin(ScrollTrigger)\` di dalam \`gsap.context(..., ref)\` + \`return () => ctx.revert()\`.
3. **\`RevealCard\`** (\`"use client"\`) — Membungkus setiap card/stat/bento memakai \`motion.div\` dari \`motion/react\` dengan \`initial\`, \`whileInView\`, \`viewport={{ once: true, amount: 0.12 }}\`, dan \`whileHover\` yang membaca token profil motion serta memeriksa \`useReducedMotion()\` + media query \`(hover: hover) and (pointer: fine)\`. Sertakan juga atribut \`data-vk-motion="card"\` untuk paritas semantik.
4. **\`RevealSection\`** (\`"use client"\`) — Wadah section/list yang membungkus blok bertingkat atau daftar hasil fetch async dan memicu \`ScrollTrigger.refresh()\` aman setelah data ter-render.

### Contoh Referensi Minimal

\`\`\`tsx
"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";
import { motion, useReducedMotion } from "motion/react";

gsap.registerPlugin(ScrollTrigger);

export function MotionProvider({
  children,
  lenisEnabled = true,
  lerp = 0.1,
  duration = 1.0,
}: {
  children: ReactNode;
  lenisEnabled?: boolean;
  lerp?: number;
  duration?: number;
}) {
  const pathname = usePathname();
  const reduced = useReducedMotion();

  useEffect(() => {
    if (reduced || !lenisEnabled) return;
    const lenis = new Lenis({ lerp, duration, smoothWheel: true });
    const onTick = (time: number) => lenis.raf(time * 1000);
    lenis.on("scroll", ScrollTrigger.update);
    gsap.ticker.add(onTick);
    gsap.ticker.lagSmoothing(0);
    return () => {
      gsap.ticker.remove(onTick);
      lenis.destroy();
    };
  }, [reduced, lenisEnabled, lerp, duration]);

  useEffect(() => {
    if (!reduced) {
      const id = requestAnimationFrame(() => ScrollTrigger.refresh());
      return () => cancelAnimationFrame(id);
    }
  }, [pathname, reduced]);

  return <>{children}</>;
}

export function SplitWordsHeading({
  text,
  as: Tag = "h1",
  className,
  y = 14,
  duration = 0.45,
  stagger = 0.04,
}: {
  text: string;
  as?: "h1" | "h2" | "h3";
  className?: string;
  y?: number;
  duration?: number;
  stagger?: number;
}) {
  const ref = useRef<HTMLHeadingElement | null>(null);
  const reduced = useReducedMotion();
  const words = text.trim().split(/\\s+/);

  useEffect(() => {
    if (reduced || !ref.current) return;
    const ctx = gsap.context(() => {
      const els = ref.current?.querySelectorAll("[data-word]");
      if (!els?.length) return;
      gsap.from(els, {
        y,
        opacity: 0,
        duration,
        stagger,
        ease: "power3.out",
        clearProps: "transform",
        scrollTrigger: {
          trigger: ref.current,
          start: "top 90%",
          once: true,
        },
      });
    }, ref);
    return () => ctx.revert();
  }, [text, reduced, y, duration, stagger]);

  return (
    <Tag ref={ref} aria-label={text} className={className} data-vk-reveal="words">
      {words.map((word, index) => (
        <span
          key={\`\${word}-\${index}\`}
          data-word=""
          aria-hidden="true"
          className="inline-block will-change-transform"
        >
          {word}
          {index < words.length - 1 ? "\\u00A0" : ""}
        </span>
      ))}
    </Tag>
  );
}

export function RevealCard({
  children,
  className,
  enterY = 14,
  enterScale = 0.99,
  duration = 0.36,
  hoverY = -3,
  hoverX = 0,
  hoverScale = 1.01,
}: {
  children: ReactNode;
  className?: string;
  enterY?: number;
  enterScale?: number;
  duration?: number;
  hoverY?: number;
  hoverX?: number;
  hoverScale?: number;
}) {
  const reduced = useReducedMotion();
  const [canHover, setCanHover] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(hover: hover) and (pointer: fine)");
    const update = () => setCanHover(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  if (reduced) {
    return (
      <div className={className} data-vk-motion="card">
        {children}
      </div>
    );
  }

  return (
    <motion.div
      className={className}
      data-vk-motion="card"
      initial={{ opacity: 0, y: enterY, scale: enterScale }}
      whileInView={{ opacity: 1, y: 0, scale: 1 }}
      viewport={{ once: true, amount: 0.12 }}
      transition={{ duration, ease: [0.22, 1, 0.36, 1] }}
      whileHover={canHover ? { y: hoverY, x: hoverX, scale: hoverScale } : undefined}
    >
      {children}
    </motion.div>
  );
}

export function RevealSection({
  children,
  className,
  refreshKey,
}: {
  children: ReactNode;
  className?: string;
  refreshKey?: unknown;
}) {
  const reduced = useReducedMotion();

  useEffect(() => {
    if (reduced || refreshKey === undefined) return;
    const id = requestAnimationFrame(() => ScrollTrigger.refresh());
    return () => cancelAnimationFrame(id);
  }, [reduced, refreshKey]);

  return (
    <motion.section
      className={className}
      initial={reduced ? false : { opacity: 0, y: 12 }}
      whileInView={reduced ? undefined : { opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.12 }}
      transition={{ duration: 0.34, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </motion.section>
  );
}
\`\`\`

### Anti-Patterns (Dilarang Keras)

- **Dilarang** hanya menempelkan atribut HTML statis \`data-vk-reveal="words"\` atau kelas \`.nb-card\`/\`.vk-card\` di React tanpa memanggil runtime primitif (\`SplitWordsHeading\`, \`RevealCard\`, \`RevealSection\`, \`MotionProvider\`).
- **Dilarang** memakai \`document.querySelectorAll("[data-vk-motion]")\` satu kali di \`useEffect([], [])\` pada layout root; pola DOM imperatif sekali jalan melewatkan elemen tab, modal, filter, dan data yang di-render dinamis maupun dobel cleanup React 19 StrictMode.`;

