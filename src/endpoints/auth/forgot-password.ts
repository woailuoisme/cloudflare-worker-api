/**
 * POST /api/auth/forgot-password
 *
 * Sends OTP email to allow password reset.
 * Rate limited: 5 per hour per email.
 */

import type { Context } from 'hono';
import type { z } from 'zod';
import type { ForgotPasswordSchema } from '@/contracts/api.contract';
import { success } from '@/lib/response';
import { createAuthService } from '@/services/auth.service';

export async function forgotPasswordHandler(c: Context): Promise<Response> {
	const authService = createAuthService(c.env);
	const validated = (c as any).validated as z.infer<
		typeof ForgotPasswordSchema
	>;

	await authService.forgotPassword(validated.email);

	// Always return 200 to prevent email enumeration
	c.res.status = 200;
	return c.json(success({}, 200, 'If the email exists, an OTP has been sent'));
}
