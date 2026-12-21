import Link from "next/link";
import { resolveLocale } from "@/i18n/resolve-locale";
import { getDictionary } from "@/i18n/get-dictionary";
import { LanguageSwitcher } from "@/components/layout/LanguageSwitcher";
import { Badge } from "@/components/ui/Badge";
import { ButtonLink } from "@/components/ui/Button";
import { Card, CardContent, CardTitle } from "@/components/ui/Card";
import { LexiCompanion } from "@/components/lexi/LexiCompanion";

export default async function MarketingPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const locale = await resolveLocale(params);
  const dict = getDictionary(locale);

  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground">
      <header className="h-16 bg-surface border-b border-border px-4 sm:px-8 flex items-center justify-between sticky top-0 z-30">
        <Link
          href={`/${locale}`}
          className="flex items-center gap-2.5 font-semibold text-navy-900"
        >
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-navy-900 text-white text-xs font-bold">
            LO
          </span>
          <span className="text-base">{dict.common.appName}</span>
        </Link>

        <div className="flex items-center gap-3">
          <LanguageSwitcher
            locale={locale}
            arLabel={dict.common.switchToAr}
            frLabel={dict.common.switchToFr}
          />
          <ButtonLink href={`/${locale}/login`} variant="secondary" size="sm">
            {dict.common.signIn}
          </ButtonLink>
          <ButtonLink href={`/${locale}/dashboard`} variant="primary" size="sm">
            {dict.common.openDashboard}
          </ButtonLink>
        </div>
      </header>

      <main className="flex-1">
        <section className="max-w-6xl mx-auto px-4 sm:px-8 py-16 sm:py-24">
          <div className="max-w-3xl space-y-6">
            <Badge variant="navy">{dict.marketing.badge}</Badge>
            <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-navy-950 leading-tight">
              {dict.marketing.heroTitle}
            </h1>
            <p className="text-base sm:text-lg text-foreground-muted leading-relaxed">
              {dict.marketing.heroSubtitle}
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <ButtonLink href={`/${locale}/login`} variant="primary" size="lg">
                {dict.marketing.primaryCta}
              </ButtonLink>
              <ButtonLink
                href={`/${locale}/dashboard`}
                variant="secondary"
                size="lg"
              >
                {dict.marketing.secondaryCta}
              </ButtonLink>
            </div>
          </div>
        </section>

        <section className="border-t border-border bg-surface py-14 sm:py-20">
          <div className="max-w-6xl mx-auto px-4 sm:px-8 space-y-8">
            <div className="flex items-center justify-between">
              <h2 className="text-xl sm:text-2xl font-semibold text-navy-950">
                {dict.marketing.pillarsTitle}
              </h2>
              <Badge variant="outline">{dict.common.phaseBadge}</Badge>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {dict.marketing.pillars.map((pillar) => (
                <Card key={pillar.title} className="bg-background">
                  <CardContent className="space-y-2.5">
                    <CardTitle>{pillar.title}</CardTitle>
                    <p className="text-sm text-foreground-muted leading-relaxed">
                      {pillar.description}
                    </p>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-border bg-surface py-6 px-4 sm:px-8 text-center text-xs text-foreground-muted">
        {dict.common.appName} — {dict.common.tagline}
      </footer>

      <LexiCompanion dictionary={dict.lexi} contextKey="marketing" />
    </div>
  );
}
