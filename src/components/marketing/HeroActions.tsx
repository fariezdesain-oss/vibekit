"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { MotionConfig, motion } from "motion/react";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const CTA_SPRING = {
  type: "spring",
  stiffness: 450,
  damping: 26,
  mass: 0.7,
} as const;

export function HeroActions() {
  return (
    <MotionConfig reducedMotion="user">
      <div className="mt-5 sm:mt-7 flex flex-wrap items-center justify-center gap-2.5 sm:gap-3">
        <motion.div
          whileHover={{ y: -2, scale: 1.02 }}
          whileTap={{ y: 1, scale: 0.97 }}
          transition={CTA_SPRING}
          className="inline-flex"
        >
          <Link
            href="/register"
            className={cn(
              buttonVariants({ variant: "primary", size: "lg" }),
              "group min-h-11 touch-manipulation transition-[opacity,box-shadow] duration-200 hover:opacity-95 hover:shadow-[0_10px_24px_-8px_rgba(6,95,75,0.45)] active:shadow-[0_4px_12px_-4px_rgba(6,95,75,0.35)] dark:hover:shadow-[0_10px_24px_-8px_rgba(34,211,166,0.35)] dark:active:shadow-[0_4px_12px_-4px_rgba(34,211,166,0.25)]",
            )}
          >
            Mulai Sekarang
            <ArrowRight
              className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1 group-active:translate-x-0.5"
              aria-hidden="true"
            />
          </Link>
        </motion.div>

        <motion.div
          whileHover={{ y: -2, scale: 1.015 }}
          whileTap={{ y: 1, scale: 0.97 }}
          transition={CTA_SPRING}
          className="inline-flex"
        >
          <Link
            href="/app"
            prefetch={false}
            className={cn(
              buttonVariants({ variant: "secondary", size: "lg" }),
              "min-h-11 touch-manipulation transition-[border-color,background-color,box-shadow] duration-200 hover:border-accent/60 hover:bg-surface hover:shadow-[0_8px_20px_-10px_rgba(15,23,42,0.16)] active:border-accent/70 dark:hover:shadow-[0_8px_20px_-10px_rgba(34,211,166,0.18)]",
            )}
          >
            Masuk ke Dashboard
          </Link>
        </motion.div>
      </div>
    </MotionConfig>
  );
}
