"use client";

import { Cpu, GitBranch, Layers } from "lucide-react";
import { MotionConfig, motion } from "motion/react";

export type StepIconKey = "layers" | "git-branch" | "cpu";

export interface MarketingStep {
  iconKey: StepIconKey;
  title: string;
  description: string;
}

const STEP_ICONS = {
  layers: Layers,
  "git-branch": GitBranch,
  cpu: Cpu,
} as const;

export function StepCards({ steps }: { steps: readonly MarketingStep[] }) {
  return (
    <MotionConfig reducedMotion="user">
      <div className="grid gap-4 sm:gap-5 lg:gap-7 md:grid-cols-3">
        {steps.map((step) => {
          const Icon = STEP_ICONS[step.iconKey];
          return (
            <motion.article
              key={step.title}
              whileHover={{ y: -6, scale: 1.015 }}
              whileTap={{ y: -4, scale: 1.02 }}
              transition={{
                type: "spring",
                stiffness: 400,
                damping: 24,
                mass: 0.75,
              }}
              className="group flex flex-col gap-2 sm:gap-3 rounded-[10px] sm:rounded-[12px] border border-border bg-surface p-3.5 sm:p-5 text-foreground select-none touch-manipulation transition-[border-color,box-shadow,background-color] duration-200 hover:border-accent/55 hover:bg-surface-elevated/40 hover:shadow-[0_14px_30px_-12px_rgba(6,95,75,0.16)] active:border-accent/65 active:bg-surface-elevated/55 active:shadow-[0_14px_30px_-12px_rgba(6,95,75,0.22)] dark:hover:shadow-[0_16px_34px_-14px_rgba(34,211,166,0.16)] dark:active:shadow-[0_16px_34px_-14px_rgba(34,211,166,0.22)]"
            >
              <div className="flex h-8 w-8 sm:h-10 sm:w-10 items-center justify-center rounded-[8px] sm:rounded-[10px] bg-accent/15 text-accent transition-[transform,background-color] duration-200 group-hover:scale-105 group-hover:bg-accent/20 group-active:scale-105 group-active:bg-accent/20">
                <Icon className="h-4 w-4 sm:h-5 sm:w-5" aria-hidden="true" />
              </div>
              <h2 className="text-sm sm:text-base font-semibold">
                {step.title}
              </h2>
              <p className="text-xs sm:text-sm text-muted leading-relaxed">
                {step.description}
              </p>
            </motion.article>
          );
        })}
      </div>
    </MotionConfig>
  );
}
