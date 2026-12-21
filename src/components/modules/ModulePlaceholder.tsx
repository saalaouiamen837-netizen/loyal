import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/get-dictionary";
import { AppShell } from "@/components/layout/AppShell";
import { Badge } from "@/components/ui/Badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/Card";
import type { LexiContextKey } from "@/components/lexi/LexiCompanion";

interface ModulePlaceholderProps {
  locale: Locale;
  dictionary: Dictionary;
  title: string;
  contextKey: LexiContextKey;
}

export function ModulePlaceholder({
  locale,
  dictionary,
  title,
  contextKey,
}: ModulePlaceholderProps) {
  return (
    <AppShell locale={locale} dictionary={dictionary} contextKey={contextKey}>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl font-bold text-navy-950">{title}</h1>
          <Badge variant="outline">{dictionary.common.statusPlanned}</Badge>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>{dictionary.common.modulePendingTitle}</CardTitle>
            <CardDescription>{dictionary.common.modulePendingBody}</CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-foreground-muted leading-relaxed">
              {dictionary.lexi.contexts[contextKey]}
            </p>
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}
