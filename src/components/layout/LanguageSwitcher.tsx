"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { Locale } from "@/i18n/config";

interface LanguageSwitcherProps {
  locale: Locale;
  arLabel: string;
  frLabel: string;
}

export function LanguageSwitcher({
  locale,
  arLabel,
  frLabel,
}: LanguageSwitcherProps) {
  const pathname = usePathname() || `/${locale}`;

  const buildTargetPath = (targetLocale: Locale) => {
    const segments = pathname.split("/");
    if (segments[1] === "ar" || segments[1] === "fr") {
      segments[1] = targetLocale;
      return segments.join("/") || `/${targetLocale}`;
    }
    return `/${targetLocale}${pathname.startsWith("/") ? pathname : `/${pathname}`}`;
  };

  return (
    <div
      className="inline-flex items-center rounded-lg border border-border bg-surface-muted p-0.5 text-xs"
      role="group"
      aria-label="Language switcher"
    >
      <Link
        href={buildTargetPath("ar")}
        className={`px-2.5 py-1 rounded-md font-medium transition-colors ${
          locale === "ar"
            ? "bg-navy-900 text-white shadow-xs"
            : "text-foreground-muted hover:text-foreground"
        }`}
      >
        {arLabel}
      </Link>
      <Link
        href={buildTargetPath("fr")}
        className={`px-2.5 py-1 rounded-md font-medium transition-colors ${
          locale === "fr"
            ? "bg-navy-900 text-white shadow-xs"
            : "text-foreground-muted hover:text-foreground"
        }`}
      >
        {frLabel}
      </Link>
    </div>
  );
}
