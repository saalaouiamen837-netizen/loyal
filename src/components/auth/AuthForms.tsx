"use client";

import Link from "next/link";
import { useActionState } from "react";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/get-dictionary";
import {
  requestPasswordResetAction,
  signInAction,
  signUpInitialLawyerAction,
  updatePasswordAction,
  type AuthActionState,
} from "@/server/auth/actions";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";

const initialState: AuthActionState = { status: "idle" };

function StatusBanner({ state }: { state: AuthActionState }) {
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

export function LoginForm({
  locale,
  dict,
  isSupabaseConfigured,
}: {
  locale: Locale;
  dict: Dictionary;
  isSupabaseConfigured: boolean;
}) {
  const [state, action, pending] = useActionState(signInAction, initialState);

  return (
    <div className="space-y-4">
      {!isSupabaseConfigured && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
          {dict.auth.supabaseUnconfiguredNotice}
        </div>
      )}
      <StatusBanner state={state} />
      <form action={action} className="space-y-4">
        <input type="hidden" name="locale" value={locale} />
        <Input
          id="login-email"
          name="email"
          type="email"
          required
          label={dict.auth.emailLabel}
          placeholder={dict.auth.emailPlaceholder}
        />
        <Input
          id="login-password"
          name="password"
          type="password"
          required
          minLength={8}
          label={dict.auth.passwordLabel}
          placeholder={dict.auth.passwordPlaceholder}
        />
        <div className="flex justify-end">
          <Link
            href={`/${locale}/forgot-password`}
            className="text-xs text-navy-900 hover:underline"
          >
            {dict.auth.forgotPasswordLink}
          </Link>
        </div>
        <Button type="submit" className="w-full" disabled={pending || !isSupabaseConfigured}>
          {dict.auth.submitLogin}
        </Button>
      </form>
    </div>
  );
}

export function RegisterForm({
  locale,
  dict,
  isSupabaseConfigured,
  isRegistrationAllowed,
}: {
  locale: Locale;
  dict: Dictionary;
  isSupabaseConfigured: boolean;
  isRegistrationAllowed: boolean;
}) {
  const [state, action, pending] = useActionState(
    signUpInitialLawyerAction,
    initialState
  );

  return (
    <div className="space-y-4">
      {!isSupabaseConfigured && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
          {dict.auth.supabaseUnconfiguredNotice}
        </div>
      )}
      {isSupabaseConfigured && !isRegistrationAllowed && (
        <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700">
          {dict.auth.registrationClosedNotice}
        </div>
      )}
      <StatusBanner state={state} />
      <form action={action} className="space-y-4">
        <input type="hidden" name="locale" value={locale} />
        <Input
          id="register-name"
          name="fullName"
          type="text"
          required
          minLength={2}
          label={dict.auth.fullNameLabel}
          placeholder={dict.auth.fullNamePlaceholder}
          disabled={!isRegistrationAllowed || !isSupabaseConfigured}
        />
        <Input
          id="register-bar"
          name="barRegistrationNumber"
          type="text"
          label={dict.auth.barNumberLabel}
          placeholder={dict.auth.barNumberPlaceholder}
          disabled={!isRegistrationAllowed || !isSupabaseConfigured}
        />
        <Input
          id="register-email"
          name="email"
          type="email"
          required
          label={dict.auth.emailLabel}
          placeholder={dict.auth.emailPlaceholder}
          disabled={!isRegistrationAllowed || !isSupabaseConfigured}
        />
        <Input
          id="register-password"
          name="password"
          type="password"
          required
          minLength={8}
          label={dict.auth.passwordLabel}
          placeholder={dict.auth.passwordPlaceholder}
          disabled={!isRegistrationAllowed || !isSupabaseConfigured}
        />
        <Button
          type="submit"
          className="w-full"
          disabled={pending || !isSupabaseConfigured || !isRegistrationAllowed}
        >
          {dict.auth.submitRegister}
        </Button>
      </form>
    </div>
  );
}

export function ForgotPasswordForm({
  locale,
  dict,
  isSupabaseConfigured,
}: {
  locale: Locale;
  dict: Dictionary;
  isSupabaseConfigured: boolean;
}) {
  const [state, action, pending] = useActionState(
    requestPasswordResetAction,
    initialState
  );

  return (
    <div className="space-y-4">
      <StatusBanner state={state} />
      <form action={action} className="space-y-4">
        <input type="hidden" name="locale" value={locale} />
        <Input
          id="forgot-email"
          name="email"
          type="email"
          required
          label={dict.auth.emailLabel}
          placeholder={dict.auth.emailPlaceholder}
        />
        <Button type="submit" className="w-full" disabled={pending || !isSupabaseConfigured}>
          {dict.auth.submitForgotPassword}
        </Button>
      </form>
    </div>
  );
}

export function ResetPasswordForm({
  locale,
  dict,
  isSupabaseConfigured,
}: {
  locale: Locale;
  dict: Dictionary;
  isSupabaseConfigured: boolean;
}) {
  const [state, action, pending] = useActionState(updatePasswordAction, initialState);

  return (
    <div className="space-y-4">
      <StatusBanner state={state} />
      <form action={action} className="space-y-4">
        <input type="hidden" name="locale" value={locale} />
        <Input
          id="reset-password"
          name="password"
          type="password"
          required
          minLength={8}
          label={dict.auth.passwordLabel}
          placeholder={dict.auth.passwordPlaceholder}
        />
        <Button type="submit" className="w-full" disabled={pending || !isSupabaseConfigured}>
          {dict.auth.submitResetPassword}
        </Button>
      </form>
    </div>
  );
}
