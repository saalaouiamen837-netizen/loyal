import Link from "next/link";
import type { ReactNode } from "react";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/get-dictionary";
import { LanguageSwitcher } from "./LanguageSwitcher";
import { LexiCompanion } from "@/components/lexi/LexiCompanion";

interface AuthLayoutShellProps {
  locale: Locale;
  dictionary: Dictionary;
  children: ReactNode;
}

export function AuthLayoutShell({
  locale,
  dictionary,
  children,
}: AuthLayoutShellProps) {
  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground">
      <header className="h-16 bg-surface border-b border-border px-4 sm:px-8 flex items-center justify-between">
        <Link
          href={`/${locale}`}
          className="flex items-center gap-2.5 font-semibold text-navy-900"
        >
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-navy-900 text-white text-xs font-bold">
            LO
          </span>
          <span>{dictionary.common.appName}</span>
        </Link>
        <LanguageSwitcher
          locale={locale}
          arLabel={dictionary.common.switchToAr}
          frLabel={dictionary.common.switchToFr}
        />
      </header>

      <main className="flex-1 flex items-center justify-center p-4 sm:p-8">
        <div className="w-full max-w-md">{children}</div>
      </main>

      <LexiCompanion dictionary={dictionary.lexi} contextKey="auth" />
    </div>
  );
}
