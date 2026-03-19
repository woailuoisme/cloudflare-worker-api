/**
 * Email Service using Resend
 *
 * Sends transactional emails (OTP verification, password reset).
 * Uses Resend API: https://resend.com
 */

import { Resend } from 'resend';
import { error as logError } from '@/lib/logger';

let resendClient: Resend | null = null;
let cachedApiKey: string | null = null;

function getResendClient(apiKey: string): Resend {
	if (!resendClient || cachedApiKey !== apiKey) {
		resendClient = new Resend(apiKey);
		cachedApiKey = apiKey;
	}
	return resendClient;
}

interface EmailOptions {
	to: string;
	subject: string;
	html: string;
	text?: string;
	from?: string;
}

/**
 * Send an email via Resend
 */
export async function sendEmail(
	options: EmailOptions
): Promise<{ success: boolean; messageId?: string }> {
	const apiKey = process.env['RESEND_API_KEY'];
	if (!apiKey) {
		throw new Error('RESEND_API_KEY is not set');
	}

	const from =
		options.from || process.env['RESEND_FROM_EMAIL'] || 'noreply@localhost';

	try {
		const resend = getResendClient(apiKey);
		const result = await resend.emails.send({
			from,
			to: options.to,
			subject: options.subject,
			html: options.html,
			text: options.text,
		});

		return {
			success: true,
			messageId: result.data?.id,
		};
	} catch (error: any) {
		logError('Email send failed', { error: error.message });
		throw error;
	}
}

/**
 * Send OTP verification email
 */
export async function sendOTPEmail(
	to: string,
	otp: string,
	purpose: 'email_verify' | 'password_reset'
): Promise<{ success: boolean; messageId?: string }> {
	const subject =
		purpose === 'password_reset'
			? 'Password Reset OTP'
			: 'Verify Your Email - OTP';

	const html = `
    <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto;">
      <h1>${purpose === 'password_reset' ? '🔐 Password Reset' : '✅ Verify Your Email'}</h1>
      <p>Your one-time password (OTP) is:</p>
      <div style="font-size: 24px; font-weight: bold; letter-spacing: 4px; margin: 20px 0;">${otp}</div>
      <p>This OTP is valid for <strong>10 minutes</strong>.</p>
      <p>If you did not request this, please ignore this email.</p>
      <hr style="margin: 30px 0; border: none; border-top: 1px solid #eee;" />
      <p style="color: #888; font-size: 12px;">
        Sent by Worker Auth API<br>
        If you're having trouble with the button above, copy and paste the URL below into your web browser.
      </p>
    </div>
  `;

	const text = `
${purpose === 'password_reset' ? 'Password Reset OTP' : 'Verify Your Email'}

Your OTP code: ${otp}

Valid for 10 minutes.

If you didn't request this, please ignore this email.

---

Sent by Worker Auth API
  `;

	return sendEmail({
		to,
		subject,
		html,
		text,
	});
}
