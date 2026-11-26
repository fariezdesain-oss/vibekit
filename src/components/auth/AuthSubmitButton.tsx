"use client";

import { AnimatePresence, MotionConfig, motion } from "motion/react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export type AuthSubmitPhase = "idle" | "submitting" | "redirecting";

interface AuthSubmitButtonProps {
  phase: AuthSubmitPhase;
  idleLabel: string;
  submittingLabel: string;
  redirectingLabel?: string;
  className?: string;
}

export function AuthSubmitButton({
  phase,
  idleLabel,
  submittingLabel,
  redirectingLabel = "Membuka dashboard...",
  className,
}: AuthSubmitButtonProps) {
  const isBusy = phase !== "idle";
  const activeLabel =
    phase === "redirecting" ? redirectingLabel : submittingLabel;

  return (
    <MotionConfig reducedMotion="user">
      <Button
        type="submit"
        disabled={isBusy}
        aria-busy={isBusy}
        className={cn(
          "relative w-full overflow-hidden",
          isBusy && "disabled:opacity-95",
          className,
        )}
      >
        {isBusy && (
          <motion.span
            aria-hidden="true"
            initial={{ x: "-100%" }}
            animate={{ x: "200%" }}
            transition={{
              repeat: Infinity,
              duration: 1.45,
              ease: "easeInOut",
            }}
            className="pointer-events-none absolute inset-y-0 left-0 w-1/2 -skew-x-12 bg-gradient-to-r from-transparent via-white/25 to-transparent dark:via-black/15"
          />
        )}

        <span className="relative z-10 inline-flex items-center justify-center gap-2">
          {isBusy && (
            <motion.svg
              viewBox="0 0 24 24"
              fill="none"
              aria-hidden="true"
              className="h-4 w-4 shrink-0"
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
                strokeOpacity="0.25"
                strokeWidth="2.5"
              />
              <path
                d="M12 3a9 9 0 0 1 9 9"
                stroke="currentColor"
                strokeWidth="2.5"
                strokeLinecap="round"
              />
            </motion.svg>
          )}

          <AnimatePresence mode="wait" initial={false}>
            <motion.span
              key={isBusy ? phase : "idle"}
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.16, ease: "easeOut" }}
            >
              {isBusy ? activeLabel : idleLabel}
            </motion.span>
          </AnimatePresence>
        </span>
      </Button>
    </MotionConfig>
  );
}
