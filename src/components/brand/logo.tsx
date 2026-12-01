import { cn } from "@/lib/utils";

interface LogoProps {
  /** "full" = icon + LINKR wordmark, "icon" = the symbol only */
  variant?: "full" | "icon";
  /** "dark" = for dark backgrounds (white + electric green), "light" = for white backgrounds */
  theme?: "dark" | "light";
  className?: string;
}

const COLORS = {
  dark: { ink: "#FFFFFF", accent: "#00E5A0" },
  light: { ink: "#0A1128", accent: "#00C48A" },
};

/** Official LINKR logo as flat vector shapes (no font needed). */
export function Logo({ variant = "full", theme = "dark", className }: LogoProps) {
  const { ink, accent } = COLORS[theme];

  if (variant === "icon") {
    return (
      <svg viewBox="10 10 80 80" className={cn("h-8 w-8", className)} role="img" aria-label="LINKR">
        <path fill={ink} d="M10 40H32V68H60V90H10Z" />
        <path fill={accent} d="M90 60H68V32H40V10H90Z" />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 360 90" className={cn("h-8 w-auto", className)} role="img" aria-label="LINKR">
      <g transform="translate(-10.5 -10.5) scale(1.05)">
        <path fill={ink} d="M10 40H32V68H60V90H10Z" />
        <path fill={accent} d="M90 60H68V32H40V10H90Z" />
      </g>
      <g transform="translate(110 12)" fill={ink}>
        <path d="M0 0H14V46H40V60H0Z" />
        <rect x="52" y="0" width="14" height="60" />
        <g transform="translate(78 0)">
          <rect width="14" height="60" />
          <rect x="34" width="14" height="60" />
          <path d="M0 0H15.2L48 60H32.8Z" />
        </g>
        <g transform="translate(138 0)">
          <rect width="14" height="60" />
          <path d="M29.5 0H48L14 41.2V18.8Z" />
          <path d="M29.5 60H48L14 18.8V41.2Z" />
        </g>
        <g transform="translate(198 0)">
          <rect width="14" height="60" />
          <path fillRule="evenodd" d="M0 0H26A22 22 0 0 1 26 44H0ZM14 14H26A8 8 0 0 1 26 30H14Z" />
          <path d="M15 36H30L48 60H33Z" />
        </g>
      </g>
    </svg>
  );
}
