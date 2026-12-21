import type { ReactNode } from "react";

type BadgeVariant = "navy" | "neutral" | "outline";

const badgeStyles: Record<BadgeVariant, string> = {
  navy: "bg-navy-100 text-navy-900 border border-navy-100",
  neutral: "bg-surface-muted text-foreground-muted border border-border",
  outline: "bg-surface text-foreground-muted border border-border",
};

export function Badge({
  children,
  variant = "neutral",
  className = "",
}: {
  children: ReactNode;
  variant?: BadgeVariant;
  className?: string;
}) {
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${badgeStyles[variant]} ${className}`}
    >
      {children}
    </span>
  );
}
