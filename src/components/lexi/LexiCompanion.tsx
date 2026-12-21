"use client";

import Image from "next/image";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import type { Dictionary } from "@/i18n/get-dictionary";

export type LexiContextKey = keyof Dictionary["lexi"]["contexts"];

interface LexiCompanionProps {
  dictionary: Dictionary["lexi"];
  contextKey: LexiContextKey;
}

export function LexiCompanion({ dictionary, contextKey }: LexiCompanionProps) {
  const params = useParams<{ locale?: string }>();
  const locale = params?.locale === "fr" ? "fr" : "ar";
  const [isOpen, setIsOpen] = useState(false);
  const [isDismissed, setIsDismissed] = useState(false);

  if (isDismissed) {
    return (
      <div className="fixed bottom-4 end-4 z-40">
        <button
          type="button"
          onClick={() => {
            setIsDismissed(false);
            setIsOpen(false);
          }}
          className="inline-flex items-center gap-2 rounded-full border border-border bg-surface px-3 py-1.5 text-xs font-medium text-navy-900 shadow-md hover:bg-surface-muted transition-colors cursor-pointer"
        >
          <span className="h-2 w-2 rounded-full bg-navy-800" />
          {dictionary.restoreLabel}
        </button>
      </div>
    );
  }

  return (
    <div className="fixed bottom-5 end-5 z-40 flex flex-col items-end gap-3">
      {isOpen && (
        <aside
          aria-label={dictionary.name}
          className="w-80 max-w-[calc(100vw-2.5rem)] rounded-2xl border border-border bg-surface shadow-xl overflow-hidden"
        >
          <div className="flex items-center justify-between bg-navy-900 px-4 py-3 text-white">
            <div className="flex items-center gap-2.5">
              <Image
                src="/assets/lexi/lexi-avatar.svg"
                alt={dictionary.name}
                width={32}
                height={32}
                className="rounded-full border border-white/20 bg-white"
              />
              <div>
                <p className="text-sm font-semibold leading-none">
                  {dictionary.name}
                </p>
                <p className="text-[11px] text-slate-300 mt-1">
                  {dictionary.role}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                aria-label={dictionary.minimizeLabel}
                className="rounded-md px-2 py-1 text-xs text-slate-200 hover:bg-white/10 transition-colors cursor-pointer"
              >
                —
              </button>
              <button
                type="button"
                onClick={() => setIsDismissed(true)}
                aria-label={dictionary.closeLabel}
                className="rounded-md px-2 py-1 text-xs text-slate-200 hover:bg-white/10 transition-colors cursor-pointer"
              >
                ✕
              </button>
            </div>
          </div>

          <div className="p-4 space-y-3">
            <p className="text-sm leading-relaxed text-foreground">
              {dictionary.contexts[contextKey]}
            </p>
            <Link
              href={`/${locale}/ai-assistant`}
              className="block w-full text-center rounded-lg bg-navy-900 px-3 py-2 text-xs font-medium text-white hover:bg-navy-800 transition-colors"
            >
              {locale === "fr" ? "Ouvrir Lexi AI →" : "فتح المساعد Lexi AI ←"}
            </Link>
            <div className="rounded-lg bg-surface-muted border border-border px-3 py-2 text-[11px] text-foreground-muted">
              {dictionary.phaseNote}
            </div>
          </div>
        </aside>
      )}

      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-expanded={isOpen}
        aria-label={dictionary.toggleLabel}
        className="lexi-idle-motion group flex items-center gap-2.5 rounded-full border border-border bg-surface p-1.5 pe-3.5 shadow-lg hover:border-navy-700 transition-colors cursor-pointer"
      >
        <Image
          src="/assets/lexi/lexi-avatar.svg"
          alt={dictionary.name}
          width={42}
          height={42}
          className="rounded-full"
        />
        <div className="text-start">
          <p className="text-xs font-semibold text-navy-900 leading-tight">
            {dictionary.name}
          </p>
          <p className="text-[11px] text-foreground-muted leading-tight">
            {dictionary.role}
          </p>
        </div>
      </button>
    </div>
  );
}
