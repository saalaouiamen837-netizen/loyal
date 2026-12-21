"use client";

import { useState } from "react";
import type { Locale } from "@/i18n/config";
import { getExtraFeaturesLabels } from "@/i18n/extra-features-labels";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";

const MINISTRY_PORTAL_URL =
  "https://services.justice.gov.tn/consultation/tdossierpaliersrch.php";

export function CaseFollowUpWorkspace({ locale }: { locale: Locale }) {
  const t = getExtraFeaturesLabels(locale).caseFollowUp;
  const [showEmbed, setShowEmbed] = useState(true);

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>{t.title}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm text-foreground-muted leading-relaxed">
            {t.subtitle}
          </p>

          <div className="flex flex-wrap items-center gap-3">
            <a
              href={MINISTRY_PORTAL_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-10 items-center justify-center rounded-lg bg-navy-900 px-5 text-sm font-medium text-white hover:bg-navy-800 transition-colors"
            >
              {t.openBtn} ↗
            </a>

            <Button
              type="button"
              variant="secondary"
              onClick={() => setShowEmbed((prev) => !prev)}
            >
              {showEmbed ? t.hideEmbed : t.toggleEmbed}
            </Button>
          </div>

          <div className="rounded-lg border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900 leading-relaxed">
            {t.disclaimer}
          </div>
        </CardContent>
      </Card>

      {showEmbed && (
        <Card>
          <CardContent className="space-y-3">
            <p className="text-xs text-foreground-muted">{t.embedFallbackNote}</p>
            <iframe
              src={MINISTRY_PORTAL_URL}
              title={t.title}
              sandbox="allow-forms allow-scripts allow-same-origin allow-popups"
              className="w-full h-[640px] rounded-lg border border-border bg-white"
            />
          </CardContent>
        </Card>
      )}
    </div>
  );
}
