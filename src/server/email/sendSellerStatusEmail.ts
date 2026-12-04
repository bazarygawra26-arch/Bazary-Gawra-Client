import 'server-only';

export interface SendSellerStatusEmailInput {
  to: string;
  storeName: string;
  ownerName?: string | null;
  status: 'approved' | 'rejected' | 'suspended';
  reason?: string;
  dashboardUrl: string;
}

export interface SendSellerStatusEmailResult {
  sent: boolean;
  provider: 'resend' | 'none';
  error?: string;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export async function sendSellerStatusEmail(
  input: SendSellerStatusEmailInput
): Promise<SendSellerStatusEmailResult> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const from = process.env.EMAIL_FROM?.trim() || 'Bazary Gawra <onboarding@resend.dev>';

  if (!apiKey) {
    console.info(
      `[email] RESEND_API_KEY not configured. Skipped ${input.status} email to ${input.to} for "${input.storeName}".`
    );
    return {
      sent: false,
      provider: 'none',
      error: 'RESEND_API_KEY is not configured in .env.local',
    };
  }

  const safeName = escapeHtml(input.ownerName || input.storeName);
  const safeStore = escapeHtml(input.storeName);
  const safeReason = input.reason ? escapeHtml(input.reason) : '';
  const safeUrl = escapeHtml(input.dashboardUrl);

  let subject = `Bazary Gawra — Store Application Update (${input.storeName})`;
  let html = '';
  let text = '';

  if (input.status === 'approved') {
    subject = `Your store "${input.storeName}" is approved on Bazary Gawra!`;
    html = `
      <div style="font-family:system-ui,-apple-system,sans-serif;max-width:560px;margin:0 auto;padding:24px;border:1px solid #EAE7DF;border-radius:16px;background:#ffffff;color:#171717;">
        <h2 style="margin:0 0 12px;color:#15803d;">Store Application Approved</h2>
        <p style="margin:0 0 12px;line-height:1.6;">Hello ${safeName},</p>
        <p style="margin:0 0 12px;line-height:1.6;">
          Great news! Your store <strong>${safeStore}</strong> has been reviewed and accepted by the Bazary Gawra admin team.
        </p>
        <p style="margin:0 0 16px;line-height:1.6;">
          You can now sign in to your Seller Dashboard and start posting products.
        </p>
        <p style="margin:0 0 20px;">
          <a href="${safeUrl}" style="display:inline-block;padding:12px 20px;border-radius:10px;background:#F4B942;color:#171717;font-weight:700;text-decoration:none;">
            Open Seller Dashboard
          </a>
        </p>
        <hr style="border:none;border-top:1px solid #EAE7DF;margin:20px 0;" />
        <p style="margin:0;font-size:13px;color:#525252;direction:rtl;text-align:right;">
          سڵاو ${safeName}، داواکاری فرۆشگای <strong>${safeStore}</strong> پەسەندکرا! ئێستا دەتوانیت بچیتە ژوورەوە و کاڵاکانت بڵاوبکەیتەوە.
        </p>
      </div>
    `;
    text = `Hello ${input.ownerName || input.storeName}, your store "${input.storeName}" has been approved on Bazary Gawra! You can now sign in and post products: ${input.dashboardUrl}`;
  } else if (input.status === 'rejected') {
    subject = `Update on your store "${input.storeName}" application — Bazary Gawra`;
    html = `
      <div style="font-family:system-ui,-apple-system,sans-serif;max-width:560px;margin:0 auto;padding:24px;border:1px solid #EAE7DF;border-radius:16px;background:#ffffff;color:#171717;">
        <h2 style="margin:0 0 12px;color:#b91c1c;">Store Application Update</h2>
        <p style="margin:0 0 12px;line-height:1.6;">Hello ${safeName},</p>
        <p style="margin:0 0 12px;line-height:1.6;">
          Your store application for <strong>${safeStore}</strong> was not approved at this time.
        </p>
        ${safeReason ? `<p style="margin:0 0 12px;line-height:1.6;"><strong>Reason:</strong> ${safeReason}</p>` : ''}
      </div>
    `;
    text = `Hello ${input.ownerName || input.storeName}, your store application for "${input.storeName}" was not approved.${input.reason ? ` Reason: ${input.reason}` : ''}`;
  } else {
    subject = `Notice regarding your store "${input.storeName}" — Bazary Gawra`;
    html = `
      <div style="font-family:system-ui,-apple-system,sans-serif;max-width:560px;margin:0 auto;padding:24px;border:1px solid #EAE7DF;border-radius:16px;background:#ffffff;color:#171717;">
        <h2 style="margin:0 0 12px;color:#b45309;">Store Account Suspended</h2>
        <p style="margin:0 0 12px;line-height:1.6;">Hello ${safeName},</p>
        <p style="margin:0 0 12px;line-height:1.6;">
          Your store <strong>${safeStore}</strong> has been temporarily suspended.
        </p>
        ${safeReason ? `<p style="margin:0 0 12px;line-height:1.6;"><strong>Note:</strong> ${safeReason}</p>` : ''}
      </div>
    `;
    text = `Hello ${input.ownerName || input.storeName}, your store "${input.storeName}" has been suspended.${input.reason ? ` Note: ${input.reason}` : ''}`;
  }

  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from,
        to: [input.to],
        subject,
        html,
        text,
      }),
    });

    if (!res.ok) {
      const errBody = await res.text().catch(() => '');
      console.error('[email] Resend API error:', res.status, errBody);
      return {
        sent: false,
        provider: 'resend',
        error: `Email provider returned ${res.status}`,
      };
    }

    return { sent: true, provider: 'resend' };
  } catch (err: any) {
    console.error('[email] Failed to send email:', err);
    return {
      sent: false,
      provider: 'resend',
      error: err?.message || 'Failed to send email',
    };
  }
}
