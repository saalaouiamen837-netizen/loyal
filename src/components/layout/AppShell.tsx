"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/get-dictionary";
import { LanguageSwitcher } from "./LanguageSwitcher";
import { Badge } from "@/components/ui/Badge";
import { signOutAction } from "@/server/auth/actions";
import {
  LexiCompanion,
  type LexiContextKey,
} from "@/components/lexi/LexiCompanion";

interface AppShellProps {
  locale: Locale;
  dictionary: Dictionary;
  contextKey: LexiContextKey;
  children: ReactNode;
}

export function AppShell({
  locale,
  dictionary,
  contextKey,
  children,
}: AppShellProps) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems = [
    { key: "dashboard", href: `/${locale}/dashboard`, label: dictionary.nav.dashboard },
    { key: "clients", href: `/${locale}/clients`, label: dictionary.nav.clients },
    { key: "cases", href: `/${locale}/cases`, label: dictionary.nav.cases },
    { key: "caseFollowUp", href: `/${locale}/case-follow-up`, label: locale === "fr" ? "Suivi des affaires" : "متابعة القضايا" },
    { key: "dictation", href: `/${locale}/dictation`, label: locale === "fr" ? "Dictée vocale" : "الإملاء الصوتي" },
    { key: "tasks", href: `/${locale}/tasks`, label: dictionary.nav.tasks },
    { key: "calendar", href: `/${locale}/calendar`, label: dictionary.nav.calendar },
    { key: "notes", href: `/${locale}/notes`, label: dictionary.nav.notes },
    { key: "documents", href: `/${locale}/documents`, label: dictionary.nav.documents },
    { key: "finance", href: `/${locale}/finance`, label: dictionary.nav.finance },
    { key: "notifications", href: `/${locale}/notifications`, label: locale === "fr" ? "Notifications" : "الإشعارات" },
    { key: "aiAssistant", href: `/${locale}/ai-assistant`, label: dictionary.nav.aiAssistant },
    { key: "analytics", href: `/${locale}/analytics`, label: dictionary.nav.analytics },
    { key: "activity", href: `/${locale}/activity`, label: locale === "fr" ? "Activité & Audit" : "سجل النشاط" },
    { key: "settings", href: `/${locale}/settings`, label: dictionary.nav.settings },
  ] as const;

  const renderNavLinks = (onNavigate?: () => void) => (
    <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
      {navItems.map((item) => {
        const isActive = pathname === item.href;
        return (
          <Link
            key={item.key}
            href={item.href}
            onClick={onNavigate}
            className={`flex items-center justify-between px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
              isActive
                ? "bg-navy-900 text-white"
                : "text-foreground-muted hover:bg-surface-muted hover:text-foreground"
            }`}
          >
            <span>{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );

  return (
    <div className="min-h-screen flex bg-background text-foreground">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col border-e border-border bg-surface">
        <div className="h-16 flex items-center justify-between px-5 border-b border-border">
          <Link
            href={`/${locale}`}
            className="flex items-center gap-2.5 font-semibold text-navy-900"
          >
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-navy-900 text-white text-xs font-bold">
              LO
            </span>
            <span className="text-base tracking-tight">
              {dictionary.common.appName}
            </span>
          </Link>
        </div>
        {renderNavLinks()}
        <div className="p-4 border-t border-border">
          <Link
            href={`/${locale}`}
            className="block text-xs text-foreground-muted hover:text-navy-900 transition-colors"
          >
            {dictionary.common.backToHome}
          </Link>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 w-72 max-w-[80vw] bg-surface h-full flex flex-col border-e border-border shadow-xl">
            <div className="h-16 flex items-center justify-between px-5 border-b border-border">
              <span className="font-semibold text-navy-900">
                {dictionary.common.appName}
              </span>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label={dictionary.common.mobileMenuClose}
                className="p-1.5 rounded-md text-foreground-muted hover:bg-surface-muted cursor-pointer"
              >
                ✕
              </button>
            </div>
            {renderNavLinks(() => setMobileOpen(false))}
          </aside>
        </div>
      )}

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 bg-surface border-b border-border px-4 sm:px-6 flex items-center justify-between gap-4 sticky top-0 z-30">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label={dictionary.common.mobileMenuOpen}
              className="lg:hidden inline-flex items-center justify-center h-9 w-9 rounded-lg border border-border text-foreground-muted hover:bg-surface-muted cursor-pointer"
            >
              ☰
            </button>
            <Badge variant="navy">{dictionary.common.phaseBadge}</Badge>
          </div>

          <div className="flex items-center gap-3">
            <LanguageSwitcher
              locale={locale}
              arLabel={dictionary.common.switchToAr}
              frLabel={dictionary.common.switchToFr}
            />
            <form action={signOutAction.bind(null, locale)}>
              <button
                type="submit"
                className="h-8 px-3 rounded-md border border-border bg-surface text-xs font-medium text-foreground-muted hover:bg-surface-muted hover:text-foreground transition-colors cursor-pointer"
              >
                {dictionary.auth.signOut}
              </button>
            </form>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {children}
        </main>
      </div>

      <LexiCompanion dictionary={dictionary.lexi} contextKey={contextKey} />
    </div>
  );
}
