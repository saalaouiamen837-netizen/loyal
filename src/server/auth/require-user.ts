import { createSupabaseServerClient } from "@/lib/supabase/server";

export interface ActionResult {
  status: "idle" | "error" | "success";
  message?: string;
}

export async function requireAuthenticatedUser() {
  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return { ok: false as const, error: "Supabase is not configured." };
  }

  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    return { ok: false as const, error: "Authentication required." };
  }

  return { ok: true as const, supabase, user };
}
