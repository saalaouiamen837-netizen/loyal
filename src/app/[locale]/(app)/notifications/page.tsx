import Link from "next/link";
import { resolveLocale } from "@/i18n/resolve-locale";
import { getDictionary } from "@/i18n/get-dictionary";
import { getPhase6Labels } from "@/i18n/phase6-labels";
import {
  listNotifications,
  markAllNotificationsReadAction,
  markNotificationReadAction,
  runNotificationSyncAction,
} from "@/server/notifications/actions";
import { getNotificationChannelsStatus } from "@/server/notifications/adapters";
import { AppShell } from "@/components/layout/AppShell";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";

export default async function NotificationsPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const locale = await resolveLocale(params);
  const dict = getDictionary(locale);
  const t6 = getPhase6Labels(locale);

  const [{ items, unreadCount }, channels] = await Promise.all([
    listNotifications(),
    Promise.resolve(getNotificationChannelsStatus()),
  ]);

  return (
    <AppShell locale={locale} dictionary={dict} contextKey="dashboard">
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="text-2xl font-bold text-navy-950">
                {t6.notificationsTitle}
              </h1>
              <Badge variant="navy">
                {unreadCount} {t6.unreadCount}
              </Badge>
            </div>
            <p className="text-sm text-foreground-muted mt-1">
              {t6.notificationsSubtitle}
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <form action={runNotificationSyncAction}>
              <input type="hidden" name="locale" value={locale} />
              <Button type="submit" size="sm" variant="secondary">
                {t6.syncReminders}
              </Button>
            </form>
            <form action={markAllNotificationsReadAction}>
              <input type="hidden" name="locale" value={locale} />
              <Button type="submit" size="sm" variant="primary">
                {t6.markAllRead}
              </Button>
            </form>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <Card className="lg:col-span-2">
            <CardContent className="p-0 divide-y divide-border">
              {items.length === 0 ? (
                <p className="py-10 text-center text-sm text-foreground-muted">
                  {t6.noNotifications}
                </p>
              ) : (
                items.map((n) => (
                  <div
                    key={n.id}
                    className={`p-4 sm:px-5 flex flex-wrap items-center justify-between gap-3 ${
                      !n.read_at ? "bg-navy-50/50" : ""
                    }`}
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        {!n.read_at && (
                          <span className="h-2 w-2 rounded-full bg-navy-900" />
                        )}
                        <span className="text-sm font-semibold text-navy-950">
                          {n.title}
                        </span>
                      </div>
                      <p className="text-xs text-foreground-muted">{n.body}</p>
                      {n.link_url && (
                        <Link
                          href={n.link_url}
                          className="inline-block text-xs font-medium text-navy-800 hover:underline"
                        >
                          →
                        </Link>
                      )}
                    </div>

                    {!n.read_at && (
                      <form action={markNotificationReadAction}>
                        <input type="hidden" name="id" value={n.id} />
                        <input type="hidden" name="locale" value={locale} />
                        <Button type="submit" size="sm" variant="ghost">
                          {t6.markRead}
                        </Button>
                      </form>
                    )}
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>{t6.channelsTitle}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-xs">
              {channels.map((ch) => (
                <div
                  key={ch.channel}
                  className="rounded-lg border border-border p-3 space-y-1"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-navy-900">
                      {ch.providerLabel}
                    </span>
                    <Badge variant={ch.configured ? "navy" : "neutral"}>
                      {ch.configured ? "Active" : "Setup needed"}
                    </Badge>
                  </div>
                  <p className="text-foreground-muted">{ch.note}</p>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      </div>
    </AppShell>
  );
}
