"use client";

import { useActionState } from "react";
import type { Locale } from "@/i18n/config";
import type { ProfileSettings, WorkspaceSettingsRow } from "@/server/settings/queries";
import type { AiProviderDescriptor } from "@/server/ai/providers";
import {
  updateAiPrefsAction,
  updateInvoiceSettingsAction,
  updateLocalizationSettingsAction,
  updateNotificationPrefsAction,
  updateOfficeSettingsAction,
  updateProfileSettingsAction,
} from "@/server/settings/actions";
import type { ActionResult } from "@/server/auth/require-user";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { ActionFeedback } from "./ActionFeedback";

const initialState: ActionResult = { status: "idle" };

export function ProfileSettingsForm({
  locale,
  profile,
}: {
  locale: Locale;
  profile: ProfileSettings;
}) {
  const [state, action, pending] = useActionState(
    updateProfileSettingsAction,
    initialState
  );
  const isFr = locale === "fr";

  return (
    <form action={action} className="space-y-4">
      <ActionFeedback state={state} />
      <input type="hidden" name="locale" value={locale} />
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Input
          id="fullName"
          name="fullName"
          required
          defaultValue={profile.full_name}
          label={isFr ? "Nom complet" : "الاسم الكامل"}
        />
        <Input
          id="professionalTitle"
          name="professionalTitle"
          defaultValue={profile.professional_title ?? ""}
          label={isFr ? "Titre professionnel" : "الصفة المهنية"}
        />
        <Input
          id="email"
          name="email"
          type="email"
          defaultValue={profile.email ?? ""}
          label={isFr ? "E-mail professionnel" : "البريد المهني"}
        />
        <Input
          id="phone"
          name="phone"
          defaultValue={profile.phone ?? ""}
          label={isFr ? "Téléphone" : "رقم الهاتف"}
        />
        <Input
          id="barNumber"
          name="barNumber"
          defaultValue={profile.bar_registration_number ?? ""}
          label={isFr ? "N° Barreau" : "رقم الترسيم"}
        />
        <div className="space-y-1.5">
          <label htmlFor="preferredLocale" className="block text-sm font-medium">
            {isFr ? "Langue préférée" : "اللغة المفضلة"}
          </label>
          <select
            id="preferredLocale"
            name="preferredLocale"
            defaultValue={profile.preferred_locale}
            className="w-full h-10 px-3 rounded-lg border border-border bg-surface text-sm"
          >
            <option value="ar">العربية</option>
            <option value="fr">Français</option>
          </select>
        </div>
      </div>

      <div className="space-y-1.5">
        <label htmlFor="avatar" className="block text-sm font-medium">
          {isFr ? "Photo de profil (PNG/JPG/WEBP, privé)" : "الصورة الشخصية (تخزين خاص)"}
        </label>
        <input
          id="avatar"
          name="avatar"
          type="file"
          accept=".png,.jpg,.jpeg,.webp"
          className="text-xs text-foreground-muted"
        />
      </div>

      <Button type="submit" disabled={pending}>
        {isFr ? "Enregistrer" : "حفظ التغييرات"}
      </Button>
    </form>
  );
}

export function OfficeSettingsForm({
  locale,
  settings,
}: {
  locale: Locale;
  settings: WorkspaceSettingsRow;
}) {
  const [state, action, pending] = useActionState(
    updateOfficeSettingsAction,
    initialState
  );
  const isFr = locale === "fr";

  return (
    <form action={action} className="space-y-4">
      <ActionFeedback state={state} />
      <input type="hidden" name="locale" value={locale} />
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Input
          id="officeName"
          name="officeName"
          required
          defaultValue={settings.office_name}
          label={isFr ? "Nom du cabinet" : "اسم المكتب"}
        />
        <Input
          id="officePhone"
          name="officePhone"
          defaultValue={settings.office_phone ?? ""}
          label={isFr ? "Téléphone du cabinet" : "هاتف المكتب"}
        />
        <Input
          id="officeEmail"
          name="officeEmail"
          type="email"
          defaultValue={settings.office_email ?? ""}
          label={isFr ? "E-mail du cabinet" : "بريد المكتب"}
        />
        <Input
          id="officeWebsite"
          name="officeWebsite"
          defaultValue={settings.office_website ?? ""}
          label={isFr ? "Site web" : "الموقع الإلكتروني"}
        />
      </div>
      <Input
        id="officeAddress"
        name="officeAddress"
        defaultValue={settings.office_address ?? ""}
        label={isFr ? "Adresse" : "عنوان المكتب"}
      />
      <div className="space-y-1.5">
        <label htmlFor="logo" className="block text-sm font-medium">
          {isFr ? "Logo du cabinet (PNG/JPG/WEBP)" : "شعار المكتب"}
        </label>
        <input
          id="logo"
          name="logo"
          type="file"
          accept=".png,.jpg,.jpeg,.webp"
          className="text-xs text-foreground-muted"
        />
      </div>
      <Button type="submit" disabled={pending}>
        {isFr ? "Enregistrer" : "حفظ التغييرات"}
      </Button>
    </form>
  );
}

export function LocalizationSettingsForm({
  locale,
  profile,
  settings,
}: {
  locale: Locale;
  profile: ProfileSettings;
  settings: WorkspaceSettingsRow;
}) {
  const [state, action, pending] = useActionState(
    updateLocalizationSettingsAction,
    initialState
  );
  const isFr = locale === "fr";

  return (
    <form action={action} className="space-y-4">
      <ActionFeedback state={state} />
      <input type="hidden" name="locale" value={locale} />
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <label className="block text-sm font-medium">
            {isFr ? "Langue par défaut" : "اللغة الافتراضية"}
          </label>
          <select
            name="preferredLocale"
            defaultValue={profile.preferred_locale}
            className="w-full h-10 px-3 rounded-lg border border-border bg-surface text-sm"
          >
            <option value="ar">العربية (RTL)</option>
            <option value="fr">Français (LTR)</option>
          </select>
        </div>
        <Input
          id="timezone"
          name="timezone"
          defaultValue={settings.timezone || "Africa/Tunis"}
          label={isFr ? "Fuseau horaire" : "المنطقة الزمنية"}
        />
        <div className="space-y-1.5">
          <label className="block text-sm font-medium">
            {isFr ? "Format de date" : "صيغة التاريخ"}
          </label>
          <select
            name="dateFormat"
            defaultValue={settings.date_format}
            className="w-full h-10 px-3 rounded-lg border border-border bg-surface text-sm"
          >
            <option value="DD/MM/YYYY">DD/MM/YYYY</option>
            <option value="YYYY-MM-DD">YYYY-MM-DD</option>
          </select>
        </div>
        <div className="space-y-1.5">
          <label className="block text-sm font-medium">
            {isFr ? "Format des nombres" : "صيغة الأرقام"}
          </label>
          <select
            name="numberFormat"
            defaultValue={settings.number_format}
            className="w-full h-10 px-3 rounded-lg border border-border bg-surface text-sm"
          >
            <option value="fr-TN">fr-TN (1 250,000)</option>
            <option value="ar-TN">ar-TN</option>
          </select>
        </div>
      </div>
      <Button type="submit" disabled={pending}>
        {isFr ? "Enregistrer" : "حفظ التغييرات"}
      </Button>
    </form>
  );
}

export function InvoiceSettingsForm({
  locale,
  settings,
}: {
  locale: Locale;
  settings: WorkspaceSettingsRow;
}) {
  const [state, action, pending] = useActionState(
    updateInvoiceSettingsAction,
    initialState
  );
  const isFr = locale === "fr";

  return (
    <form action={action} className="space-y-4">
      <ActionFeedback state={state} />
      <input type="hidden" name="locale" value={locale} />
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Input
          id="invoicePrefix"
          name="invoicePrefix"
          required
          defaultValue={settings.invoice_prefix}
          label={isFr ? "Préfixe facture" : "بادئة الفاتورة"}
        />
        <Input
          id="invoiceNextSeq"
          name="invoiceNextSeq"
          type="number"
          min={1}
          defaultValue={String(settings.invoice_next_seq)}
          label={isFr ? "Prochain numéro" : "الرقم التسلسلي التالي"}
        />
        <Input
          id="defaultPaymentTerms"
          name="defaultPaymentTerms"
          type="number"
          min={0}
          defaultValue={String(settings.default_payment_terms)}
          label={isFr ? "Délai de paiement (jours)" : "مهلة الدفع (أيام)"}
        />
      </div>

      <div className="space-y-2 text-sm">
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            name="showOfficeOnInvoices"
            defaultChecked={settings.show_office_on_invoices}
          />
          <span>
            {isFr
              ? "Afficher les coordonnées du cabinet sur les factures PDF"
              : "إظهار بيانات المكتب في فواتير PDF"}
          </span>
        </label>
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            name="showLogoOnInvoices"
            defaultChecked={settings.show_logo_on_invoices}
          />
          <span>
            {isFr ? "Inclure le logo sur les factures" : "تضمين الشعار في الفواتير"}
          </span>
        </label>
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            name="taxEnabled"
            defaultChecked={settings.tax_enabled}
          />
          <span>
            {isFr
              ? "Activer une taxe explicite (désactivée par défaut)"
              : "تفعيل ضريبة مخصصة يدوياً (معطلة افتراضياً)"}
          </span>
        </label>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Input
          id="taxLabel"
          name="taxLabel"
          defaultValue={settings.tax_label ?? ""}
          label={isFr ? "Libellé de taxe (optionnel)" : "تسمية الضريبة (اختياري)"}
        />
        <Input
          id="taxRatePercent"
          name="taxRatePercent"
          type="number"
          step="0.01"
          min="0"
          max="100"
          defaultValue={String(settings.tax_rate_percent)}
          label={isFr ? "Taux (%)" : "النسبة (%)"}
        />
      </div>

      <Button type="submit" disabled={pending}>
        {isFr ? "Enregistrer" : "حفظ التغييرات"}
      </Button>
    </form>
  );
}

export function NotificationPrefsForm({
  locale,
  settings,
}: {
  locale: Locale;
  settings: WorkspaceSettingsRow;
}) {
  const [state, action, pending] = useActionState(
    updateNotificationPrefsAction,
    initialState
  );
  const isFr = locale === "fr";
  const p = settings.notification_prefs;

  const items = [
    { key: "appointments", label: isFr ? "Rappels de rendez-vous" : "تذكيرات المواعيد" },
    { key: "deadlines", label: isFr ? "Rappels d'échéances" : "تذكيرات الآجال" },
    { key: "overdue_invoices", label: isFr ? "Factures en retard" : "تنبيهات الفواتير المتأخرة" },
    { key: "payments", label: isFr ? "Nouveaux paiements" : "إشعارات الدفوعات" },
    { key: "document_processing", label: isFr ? "Échecs OCR / documents" : "تنبيهات معالجة الوثائق" },
    { key: "email_enabled", label: isFr ? "Notifications par e-mail (si RESEND_API_KEY est configuré)" : "إشعارات البريد الإلكتروني (عند ضبط RESEND_API_KEY)" },
  ] as const;

  return (
    <form action={action} className="space-y-4">
      <ActionFeedback state={state} />
      <input type="hidden" name="locale" value={locale} />
      <div className="space-y-2.5 text-sm">
        {items.map((item) => (
          <label key={item.key} className="flex items-center gap-2">
            <input
              type="checkbox"
              name={item.key}
              defaultChecked={Boolean(p[item.key])}
            />
            <span>{item.label}</span>
          </label>
        ))}
      </div>
      <Button type="submit" disabled={pending}>
        {isFr ? "Enregistrer" : "حفظ التغييرات"}
      </Button>
    </form>
  );
}

export function AiPrefsForm({
  locale,
  settings,
  providers,
}: {
  locale: Locale;
  settings: WorkspaceSettingsRow;
  providers: AiProviderDescriptor[];
}) {
  const [state, action, pending] = useActionState(
    updateAiPrefsAction,
    initialState
  );
  const isFr = locale === "fr";
  const a = settings.ai_prefs;

  return (
    <form action={action} className="space-y-4">
      <ActionFeedback state={state} />
      <input type="hidden" name="locale" value={locale} />
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <label className="block text-sm font-medium">
            {isFr ? "Fournisseur IA préféré" : "مزوّد الذكاء الاصطناعي المفضل"}
          </label>
          <select
            name="preferred_provider"
            defaultValue={a.preferred_provider}
            className="w-full h-10 px-3 rounded-lg border border-border bg-surface text-sm"
          >
            {providers.map((p) => (
              <option key={p.id} value={p.id}>
                {p.id} ({p.configured ? "Ready" : "Not configured"})
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1.5">
          <label className="block text-sm font-medium">
            {isFr ? "Langue des réponses IA" : "لغة ردود المساعد"}
          </label>
          <select
            name="response_language"
            defaultValue={a.response_language}
            className="w-full h-10 px-3 rounded-lg border border-border bg-surface text-sm"
          >
            <option value="ar">العربية</option>
            <option value="fr">Français</option>
          </select>
        </div>

        <Input
          id="hourly_limit"
          name="hourly_limit"
          type="number"
          min={1}
          max={100}
          defaultValue={String(a.hourly_limit)}
          label={isFr ? "Limite horaire" : "الحد الساعي"}
        />
        <Input
          id="daily_limit"
          name="daily_limit"
          type="number"
          min={1}
          max={500}
          defaultValue={String(a.daily_limit)}
          label={isFr ? "Limite quotidienne" : "الحد اليومي"}
        />
      </div>

      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          name="allow_external_free"
          defaultChecked={a.allow_external_free}
        />
        <span>
          {isFr
            ? "Consentement explicite pour fournisseurs gratuits externes (désactivé par défaut)"
            : "موافقة صريحة لمزوّدي الباقات المجانية الخارجية (معطلة افتراضياً)"}
        </span>
      </label>

      <Button type="submit" disabled={pending}>
        {isFr ? "Enregistrer" : "حفظ التغييرات"}
      </Button>
    </form>
  );
}
