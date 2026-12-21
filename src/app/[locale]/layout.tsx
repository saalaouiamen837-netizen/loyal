import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { getDirection, isValidLocale, locales } from "@/i18n/config";
import { LocaleDirectionSync } from "@/components/layout/LocaleDirectionSync";

export function generateStaticParams() {
  return locales.map((locale) => ({ locale }));
}

export default async function LocaleLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;

  if (!isValidLocale(locale)) {
    notFound();
  }

  const dir = getDirection(locale);

  return (
    <div dir={dir} lang={locale} className="min-h-screen">
      <LocaleDirectionSync locale={locale} dir={dir} />
      {children}
    </div>
  );
}
