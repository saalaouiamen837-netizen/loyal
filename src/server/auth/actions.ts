"use server";

import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getAppUrl } from "@/lib/supabase/env";
import {
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
} from "./schemas";
import {
  canRegisterInitialLawyer,
  claimInitialLawyerLock,
  logAuthAuditEvent,
} from "./onboarding";
import type { Locale } from "@/i18n/config";

export interface AuthActionState {
  status: "idle" | "error" | "success";
  message?: string;
}

export async function signInAction(
  _prevState: AuthActionState,
  formData: FormData
): Promise<AuthActionState> {
  const parsed = loginSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
    locale: formData.get("locale"),
  });

  if (!parsed.success) {
    return {
      status: "error",
      message:
        formData.get("locale") === "fr"
          ? "Format d'e-mail ou de mot de passe invalide."
          : "صيغة البريد الإلكتروني أو كلمة المرور غير صالحة.",
    };
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return {
      status: "error",
      message: "Supabase is not configured in environment variables.",
    };
  }

  const { data, error } = await supabase.auth.signInWithPassword({
    email: parsed.data.email,
    password: parsed.data.password,
  });

  if (error) {
    return {
      status: "error",
      message: error.message,
    };
  }

  if (data.user) {
    await logAuthAuditEvent({
      userId: data.user.id,
      action: "auth.login",
      metadata: { locale: parsed.data.locale },
    });
  }

  redirect(`/${parsed.data.locale}/dashboard`);
}

export async function signUpInitialLawyerAction(
  _prevState: AuthActionState,
  formData: FormData
): Promise<AuthActionState> {
  const parsed = registerSchema.safeParse({
    fullName: formData.get("fullName"),
    barRegistrationNumber: formData.get("barRegistrationNumber") || undefined,
    email: formData.get("email"),
    password: formData.get("password"),
    locale: formData.get("locale"),
  });

  if (!parsed.success) {
    return {
      status: "error",
      message:
        formData.get("locale") === "fr"
          ? "Veuillez remplir tous les champs requis."
          : "يرجى ملء جميع الحقول المطلوبة بشكل صحيح.",
    };
  }

  const guard = await canRegisterInitialLawyer();
  if (!guard.allowed) {
    return {
      status: "error",
      message:
        parsed.data.locale === "ar"
          ? "تم إعداد حساب المحامي مسبقاً. التسجيل العام مغلق."
          : "Le compte de l'avocat est déjà initialisé. L'inscription publique est fermée.",
    };
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return {
      status: "error",
      message: "Supabase is not configured in environment variables.",
    };
  }

  const appUrl = getAppUrl();
  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      emailRedirectTo: `${appUrl}/${parsed.data.locale}/auth/callback`,
      data: {
        full_name: parsed.data.fullName,
        preferred_locale: parsed.data.locale,
      },
    },
  });

  if (error) {
    return { status: "error", message: error.message };
  }

  if (data.user) {
    const claimed = await claimInitialLawyerLock(data.user.id);
    if (!claimed) {
      return {
        status: "error",
        message:
          parsed.data.locale === "ar"
            ? "تم إعداد حساب المحامي مسبقاً من طلب متزامن."
            : "Le compte avocat a déjà été initialisé.",
      };
    }

    await logAuthAuditEvent({
      userId: data.user.id,
      action: "auth.initial_lawyer_registered",
      metadata: {
        hasBarNumber: Boolean(parsed.data.barRegistrationNumber),
      },
    });
  }

  if (data.user && data.session) {
    redirect(`/${parsed.data.locale}/dashboard`);
  }

  return {
    status: "success",
    message:
      parsed.data.locale === "ar"
        ? "تم إرسال رابط تأكيد البريد الإلكتروني. يرجى تأكيد حسابك ثم تسجيل الدخول."
        : "Un lien de confirmation a été envoyé à votre adresse e-mail.",
  };
}

export async function signOutAction(locale: Locale): Promise<void> {
  const supabase = await createSupabaseServerClient();
  if (supabase) {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (user) {
      await logAuthAuditEvent({
        userId: user.id,
        action: "auth.logout",
      });
    }
    await supabase.auth.signOut();
  }
  redirect(`/${locale}/login`);
}

export async function requestPasswordResetAction(
  _prevState: AuthActionState,
  formData: FormData
): Promise<AuthActionState> {
  const parsed = forgotPasswordSchema.safeParse({
    email: formData.get("email"),
    locale: formData.get("locale"),
  });

  if (!parsed.success) {
    return {
      status: "error",
      message:
        formData.get("locale") === "fr"
          ? "Veuillez saisir un e-mail valide."
          : "يرجى إدخال بريد إلكتروني صحيح.",
    };
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return {
      status: "error",
      message: "Supabase is not configured in environment variables.",
    };
  }

  const appUrl = getAppUrl();
  const { error } = await supabase.auth.resetPasswordForEmail(parsed.data.email, {
    redirectTo: `${appUrl}/${parsed.data.locale}/auth/callback?next=/${parsed.data.locale}/reset-password`,
  });

  if (error) {
    return { status: "error", message: error.message };
  }

  return {
    status: "success",
    message:
      parsed.data.locale === "ar"
        ? "إذا كان البريد مسجلاً، فقد تم إرسال رابط استعادة كلمة المرور."
        : "Si l'adresse existe, un lien de réinitialisation a été envoyé.",
  };
}

export async function updatePasswordAction(
  _prevState: AuthActionState,
  formData: FormData
): Promise<AuthActionState> {
  const parsed = resetPasswordSchema.safeParse({
    password: formData.get("password"),
    locale: formData.get("locale"),
  });

  if (!parsed.success) {
    return {
      status: "error",
      message:
        formData.get("locale") === "fr"
          ? "Le mot de passe doit contenir au moins 8 caractères."
          : "يجب أن تتكون كلمة المرور من 8 أحرف على الأقل.",
    };
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return {
      status: "error",
      message: "Supabase is not configured in environment variables.",
    };
  }

  const { data, error } = await supabase.auth.updateUser({
    password: parsed.data.password,
  });

  if (error) {
    return { status: "error", message: error.message };
  }

  if (data.user) {
    await logAuthAuditEvent({
      userId: data.user.id,
      action: "auth.password_updated",
    });
  }

  redirect(`/${parsed.data.locale}/dashboard`);
}
