export interface ChannelStatus {
  channel: "in_app" | "email" | "whatsapp";
  configured: boolean;
  providerLabel: string;
  note: string;
}

export function getNotificationChannelsStatus(): ChannelStatus[] {
  const resendKey = process.env.RESEND_API_KEY?.trim();
  const waToken = process.env.WHATSAPP_API_TOKEN?.trim();
  const waPhoneId = process.env.WHATSAPP_PHONE_NUMBER_ID?.trim();

  return [
    {
      channel: "in_app",
      configured: true,
      providerLabel: "Supabase PostgreSQL",
      note: "Active in-app notification center with deduplication.",
    },
    {
      channel: "email",
      configured: Boolean(resendKey),
      providerLabel: "Resend Adapter (Optional)",
      note: resendKey
        ? "RESEND_API_KEY configured."
        : "Not configured. Set RESEND_API_KEY in .env.local to enable email delivery.",
    },
    {
      channel: "whatsapp",
      configured: Boolean(waToken && waPhoneId),
      providerLabel: "WhatsApp Business API (Future Ready)",
      note: "Architecture ready for official WhatsApp Business API; disabled when credentials are absent.",
    },
  ];
}

export async function sendEmailNotificationAdapter(params: {
  to: string;
  subject: string;
  text: string;
}): Promise<{ status: "delivered" | "skipped_unconfigured" | "failed"; error?: string }> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  if (!apiKey) {
    return {
      status: "skipped_unconfigured",
      error: "RESEND_API_KEY is not configured.",
    };
  }

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        from: process.env.RESEND_FROM_EMAIL?.trim() || "LexOffice AI <onboarding@resend.dev>",
        to: [params.to],
        subject: params.subject,
        text: params.text,
      }),
      signal: AbortSignal.timeout(15_000),
    });

    if (!res.ok) {
      return { status: "failed", error: `Email provider returned ${res.status}` };
    }
    return { status: "delivered" };
  } catch (err) {
    return {
      status: "failed",
      error: err instanceof Error ? err.message : "Email send failed",
    };
  }
}
