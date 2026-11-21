import { cva, type VariantProps } from "class-variance-authority";
import type { ButtonHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

const buttonCva = cva(
  "inline-flex items-center justify-center whitespace-nowrap font-medium transition-colors disabled:pointer-events-none disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent cursor-pointer",
  {
    variants: {
      variant: {
        primary:
          "bg-accent text-accent-foreground hover:opacity-90 font-semibold",
        secondary:
          "bg-surface-elevated text-foreground border border-border hover:border-accent/50",
        ghost: "text-muted hover:text-foreground hover:bg-surface-elevated",
        danger:
          "bg-danger/15 text-danger border border-danger/40 hover:bg-danger/25",
        outline:
          "border border-border bg-transparent text-foreground hover:bg-surface-elevated",
      },
      size: {
        xs: "h-7 rounded-[7px] px-2 text-[11px] gap-1",
        compact:
          "h-8 sm:h-7 rounded-[7px] px-2 text-[11px] gap-1 leading-none",
        sm: "h-8 rounded-[8px] sm:rounded-[12px] px-2.5 sm:px-3 text-[11px] sm:text-xs gap-1.5 sm:gap-2",
        md: "h-9 sm:h-10 rounded-[10px] sm:rounded-[12px] px-3.5 sm:px-4 text-xs sm:text-sm gap-1.5 sm:gap-2",
        lg: "h-10 sm:h-11 rounded-[10px] sm:rounded-[12px] px-4 sm:px-6 text-sm sm:text-base gap-1.5 sm:gap-2",
        icon: "h-8 w-8 sm:h-9 sm:w-9 rounded-[10px] sm:rounded-[12px] text-xs sm:text-sm gap-0",
        "icon-xs": "h-8 w-8 sm:h-7 sm:w-7 rounded-[7px] gap-0",
      },
    },
    defaultVariants: {
      variant: "primary",
      size: "md",
    },
  },
);

export function buttonVariants(options?: Parameters<typeof buttonCva>[0]) {
  return cn(buttonCva(options));
}

export interface ButtonProps
  extends ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonCva> {}

export function Button({
  className,
  variant,
  size,
  type = "button",
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={cn(buttonCva({ variant, size }), className)}
      {...props}
    />
  );
}

