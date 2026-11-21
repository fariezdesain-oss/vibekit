import type { HTMLAttributes } from "react";
import { cn } from "@/lib/utils";

export function Card({
  className,
  ...props
}: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "rounded-[10px] sm:rounded-[12px] border border-border bg-surface p-3.5 sm:p-5 text-foreground",
        className,
      )}
      {...props}
    />
  );
}

