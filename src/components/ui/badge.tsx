import type { HTMLAttributes } from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold leading-none",
  {
    variants: {
      tone: {
        neutral: "bg-white/8 text-muted ring-1 ring-white/10",
        brand: "bg-brand/15 text-brand ring-1 ring-brand/30",
        info: "bg-sky-400/15 text-sky-300 ring-1 ring-sky-300/25",
        warn: "bg-amber-400/15 text-amber-300 ring-1 ring-amber-300/25",
        danger: "bg-red-500/15 text-red-300 ring-1 ring-red-300/25",
      },
    },
    defaultVariants: { tone: "neutral" },
  },
);

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement>, VariantProps<typeof badgeVariants> {}

export function Badge({ className, tone, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ tone }), className)} {...props} />;
}
