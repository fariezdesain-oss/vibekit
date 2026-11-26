"use client";

import { MotionConfig, motion } from "motion/react";
import { cn } from "@/lib/utils";

/**
 * Precision orbital SVG spinner used across navigation and route loading states.
 */
export function OrbitalSpinner({ className }: { className?: string }) {
  return (
    <motion.svg
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={cn("h-4 w-4 shrink-0 text-accent", className)}
      animate={{ rotate: 360 }}
      transition={{
        repeat: Infinity,
        duration: 0.85,
        ease: "linear",
      }}
    >
      <circle
        cx="12"
        cy="12"
        r="9"
        stroke="currentColor"
        strokeOpacity="0.22"
        strokeWidth="2.5"
      />
      <path
        d="M12 3a9 9 0 0 1 9 9"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
    </motion.svg>
  );
}

export function MotionReducedWrapper({
  children,
}: {
  children: React.ReactNode;
}) {
  return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
}
