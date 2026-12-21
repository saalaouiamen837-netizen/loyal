import { resolveLocale } from "@/i18n/resolve-locale";
import { getDictionary } from "@/i18n/get-dictionary";
import { getPhase3Labels } from "@/i18n/phase3-labels";
import { listTasks } from "@/server/tasks/queries";
import { listCases } from "@/server/cases/queries";
import { listClients } from "@/server/clients/queries";
import { deleteTaskAction, updateTaskStatusAction } from "@/server/tasks/actions";
import { AppShell } from "@/components/layout/AppShell";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { TaskCreateToggle } from "@/components/modules/TasksModule";

export default async function TasksPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const locale = await resolveLocale(params);
  const dict = getDictionary(locale);
  const t = getPhase3Labels(locale);

  const [tasks, cases, clients] = await Promise.all([
    listTasks(),
    listCases(),
    listClients({ status: "active" }),
  ]);

  return (
    <AppShell locale={locale} dictionary={dict} contextKey="tasks">
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-navy-950">{t.tasks.title}</h1>
            <p className="text-sm text-foreground-muted mt-1">{t.tasks.subtitle}</p>
          </div>
          <TaskCreateToggle locale={locale} cases={cases} clients={clients} />
        </div>

        <Card>
          <CardContent className="p-0 divide-y divide-border">
            {tasks.length === 0 ? (
              <p className="py-10 px-5 text-center text-sm text-foreground-muted">
                {t.noData}
              </p>
            ) : (
              tasks.map((task) => (
                <div
                  key={task.id}
                  className="p-4 sm:px-5 flex flex-wrap items-center justify-between gap-4"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-medium text-sm text-navy-950">
                        {task.title}
                      </span>
                      <Badge variant={task.priority === "urgent" ? "navy" : "outline"}>
                        {t.tasks.priorities[task.priority]}
                      </Badge>
                      <Badge variant="neutral">{t.tasks.statuses[task.status]}</Badge>
                    </div>
                    <p className="text-xs text-foreground-muted">
                      {task.cases?.reference ? `${task.cases.reference} · ` : ""}
                      {task.clients?.full_name ? `${task.clients.full_name} · ` : ""}
                      {task.due_at
                        ? new Date(task.due_at).toLocaleString(
                            locale === "ar" ? "ar-TN" : "fr-TN"
                          )
                        : "—"}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <form action={updateTaskStatusAction}>
                      <input type="hidden" name="id" value={task.id} />
                      <input type="hidden" name="locale" value={locale} />
                      <input
                        type="hidden"
                        name="status"
                        value={task.status === "done" ? "todo" : "done"}
                      />
                      <Button type="submit" size="sm" variant="secondary">
                        {task.status === "done"
                          ? t.tasks.statuses.todo
                          : t.tasks.statuses.done}
                      </Button>
                    </form>
                    <form action={deleteTaskAction}>
                      <input type="hidden" name="id" value={task.id} />
                      <input type="hidden" name="locale" value={locale} />
                      <Button type="submit" size="sm" variant="ghost">
                        {t.delete}
                      </Button>
                    </form>
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}
