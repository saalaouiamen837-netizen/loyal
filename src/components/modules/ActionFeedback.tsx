"use client";

import type { ActionResult } from "@/server/auth/require-user";

export function ActionFeedback({ state }: { state: ActionResult }) {
  if (state.status === "idle" || !state.message) return null;
  const isError = state.status === "error";
  return (
    <div
      role="alert"
      className={`rounded-lg border px-3.5 py-2.5 text-xs ${
        isError
          ? "border-red-200 bg-red-50 text-red-800"
          : "border-emerald-200 bg-emerald-50 text-emerald-800"
      }`}
    >
      {state.message}
    </div>
  );
}
