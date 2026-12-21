"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAuthenticatedUser, type ActionResult } from "@/server/auth/require-user";

const createApprovalSchema = z.object({
  locale: z.enum(["ar", "fr"]),
  conversationId: z.string().uuid().optional().or(z.literal("")),
  caseId: z.string().uuid().optional().or(z.literal("")),
  actionType: z.enum([
    "legal_draft",
    "task_suggestion",
    "appointment_suggestion",
    "create_task",
    "create_appointment",
  ]),
  title: z.string().trim().min(2).max(200),
  details: z.string().trim().max(4000).optional().or(z.literal("")),
});

export async function createApprovalRequestAction(
  _prevState: ActionResult,
  formData: FormData
): Promise<ActionResult> {
  const parsed = createApprovalSchema.safeParse({
    locale: formData.get("locale"),
    conversationId: formData.get("conversationId"),
    caseId: formData.get("caseId"),
    actionType: formData.get("actionType"),
    title: formData.get("title"),
    details: formData.get("details"),
  });

  if (!parsed.success) {
    return { status: "error", message: "Invalid approval request payload." };
  }

  const auth = await requireAuthenticatedUser();
  if (!auth.ok) {
    return { status: "error", message: auth.error };
  }

  const { data, error } = await auth.supabase
    .from("approval_requests")
    .insert({
      owner_user_id: auth.user.id,
      conversation_id: parsed.data.conversationId || null,
      case_id: parsed.data.caseId || null,
      action_type: parsed.data.actionType,
      payload: {
        title: parsed.data.title,
        details: parsed.data.details || "",
      },
      status: "pending",
    })
    .select("id")
    .single();

  if (error || !data) {
    return { status: "error", message: error?.message ?? "Insert failed." };
  }

  await auth.supabase.from("audit_logs").insert({
    owner_user_id: auth.user.id,
    action: "ai.approval_requested",
    resource_type: "approval_request",
    resource_id: data.id,
    metadata: { actionType: parsed.data.actionType },
  });

  revalidatePath(`/${parsed.data.locale}/ai-assistant`);
  return {
    status: "success",
    message:
      parsed.data.locale === "fr"
        ? "Proposition enregistrée en attente de votre approbation."
        : "تم تسجيل المقترح بانتظار موافقتك الصريحة.",
  };
}

export async function resolveApprovalRequestAction(formData: FormData): Promise<void> {
  const id = String(formData.get("id") || "");
  const locale = String(formData.get("locale") || "ar");
  const decision = String(formData.get("decision") || "");
  if (!id || !["approved", "rejected"].includes(decision)) return;

  const auth = await requireAuthenticatedUser();
  if (!auth.ok) return;

  const { data: reqRow } = await auth.supabase
    .from("approval_requests")
    .select("*")
    .eq("id", id)
    .eq("owner_user_id", auth.user.id)
    .eq("status", "pending")
    .maybeSingle();

  if (!reqRow) return;

  if (decision === "approved") {
    const payload = (reqRow.payload ?? {}) as { title?: string; details?: string };
    const title = payload.title || "AI Suggested Action";

    if (
      reqRow.action_type === "task_suggestion" ||
      reqRow.action_type === "create_task"
    ) {
      await auth.supabase.from("tasks").insert({
        owner_user_id: auth.user.id,
        case_id: reqRow.case_id,
        title,
        description: payload.details || null,
        priority: "medium",
        status: "todo",
      });
    } else if (
      reqRow.action_type === "appointment_suggestion" ||
      reqRow.action_type === "create_appointment"
    ) {
      const start = new Date(Date.now() + 24 * 60 * 60 * 1000);
      const end = new Date(start.getTime() + 60 * 60 * 1000);
      await auth.supabase.from("appointments").insert({
        owner_user_id: auth.user.id,
        case_id: reqRow.case_id,
        title,
        appointment_type: "meeting",
        starts_at: start.toISOString(),
        ends_at: end.toISOString(),
        notes: payload.details || null,
      });
    } else if (reqRow.action_type === "legal_draft" && reqRow.case_id) {
      await auth.supabase.from("notes").insert({
        owner_user_id: auth.user.id,
        case_id: reqRow.case_id,
        content: `[APPROVED DRAFT: ${title}]\n${payload.details || ""}`,
      });
    }
  }

  await auth.supabase
    .from("approval_requests")
    .update({
      status: decision,
      reviewed_at: new Date().toISOString(),
    })
    .eq("id", id)
    .eq("owner_user_id", auth.user.id);

  await auth.supabase.from("audit_logs").insert({
    owner_user_id: auth.user.id,
    action: `ai.approval_${decision}`,
    resource_type: "approval_request",
    resource_id: id,
  });

  revalidatePath(`/${locale}/ai-assistant`);
  revalidatePath(`/${locale}/tasks`);
  revalidatePath(`/${locale}/calendar`);
  revalidatePath(`/${locale}/dashboard`);
}

export async function deleteConversationAction(formData: FormData): Promise<void> {
  const id = String(formData.get("id") || "");
  const locale = String(formData.get("locale") || "ar");
  if (!id) return;

  const auth = await requireAuthenticatedUser();
  if (!auth.ok) return;

  await auth.supabase
    .from("ai_conversations")
    .delete()
    .eq("id", id)
    .eq("owner_user_id", auth.user.id);

  revalidatePath(`/${locale}/ai-assistant`);
}
