/**
 * POST /api/auth/verify-otp
 *
 * Verifies OTP code (for email verification or password reset).
 */

import type { Context } from 'hono';
import type { z } from 'zod';
import type { VerifyOTPSchema } from '@/contracts/api.contract';
import { success } from '@/lib/response';
import { createAuthService } from '@/services/auth.service';

export async function verifyOTPHandler(c: Context): Promise<Response> {
	const authService = createAuthService(c.env);
	const validated = (c as any).validated as z.infer<typeof VerifyOTPSchema>;

	await authService.verifyOTP(validated.email, validated.otp, 'email_verify');

	c.res.status = 200;
	return c.json(success({}, 200, 'Email verified successfully'));
}
