/**
 * POST /api/auth/reset-password
 *
 * Resets user password using valid OTP.
 */

import type { Context } from 'hono';
import type { z } from 'zod';
import type { ResetPasswordSchema } from '@/contracts/api.contract';
import { success } from '@/lib/response';
import { createAuthService } from '@/services/auth.service';

export async function resetPasswordHandler(c: Context): Promise<Response> {
	const authService = createAuthService(c.env);
	const validated = (c as any).validated as z.infer<typeof ResetPasswordSchema>;

	await authService.resetPassword(
		validated.email,
		validated.otp,
		validated.new_password
	);

	c.res.status = 200;
	return c.json(success({}, 200, 'Password has been reset successfully'));
}
