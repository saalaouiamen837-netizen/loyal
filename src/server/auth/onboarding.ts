import { createSupabaseAdminClient } from "@/lib/supabase/admin";

/**
 * Single-lawyer registration guard.
 * Checks workspace_owner_lock, auth.users, and public.profiles.
 */
export async function canRegisterInitialLawyer(): Promise<{
  allowed: boolean;
  reason?: string;
}> {
  const admin = createSupabaseAdminClient();
  if (!admin) {
    return {
      allowed: false,
      reason: "SUPABASE_SERVICE_ROLE_KEY is not configured.",
    };
  }

  const { count: lockCount, error: lockError } = await admin
    .from("workspace_owner_lock")
    .select("singleton_id", { count: "exact", head: true });

  if (lockError) {
    return { allowed: false, reason: lockError.message };
  }

  if ((lockCount ?? 0) > 0) {
    return {
      allowed: false,
      reason: "Single-lawyer workspace is already locked to an owner.",
    };
  }

  const { data: usersData, error: usersError } =
    await admin.auth.admin.listUsers({ page: 1, perPage: 1 });

  if (usersError) {
    return { allowed: false, reason: usersError.message };
  }

  if ((usersData?.users?.length ?? 0) > 0) {
    return {
      allowed: false,
      reason: "Single-lawyer workspace already has a registered user.",
    };
  }

  const { count, error } = await admin
    .from("profiles")
    .select("id", { count: "exact", head: true });

  if (error) {
    return { allowed: false, reason: error.message };
  }

  if ((count ?? 0) > 0) {
    return {
      allowed: false,
      reason: "Single-lawyer workspace is already initialized.",
    };
  }

  return { allowed: true };
}

/**
 * Multi-instance safe atomic claim using PostgreSQL primary key constraint on workspace_owner_lock.
 * If another server instance claimed the singleton first, this fails cleanly.
 */
export async function claimInitialLawyerLock(userId: string): Promise<boolean> {
  const admin = createSupabaseAdminClient();
  if (!admin) return false;

  const { error } = await admin.from("workspace_owner_lock").insert({
    singleton_id: true,
    owner_user_id: userId,
  });

  if (error) {
    // Clean up orphaned auth user if another instance won the race
    await admin.auth.admin.deleteUser(userId);
    return false;
  }

  return true;
}

export async function logAuthAuditEvent(params: {
  userId: string;
  action: string;
  metadata?: Record<string, unknown>;
}): Promise<void> {
  const admin = createSupabaseAdminClient();
  if (!admin) return;

  await admin.from("audit_logs").insert({
    owner_user_id: params.userId,
    action: params.action,
    resource_type: "auth",
    resource_id: params.userId,
    metadata: params.metadata ?? {},
  });
}
