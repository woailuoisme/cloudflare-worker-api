/**
 * POST /api/auth/signup
 *
 * Registers a new user and sends OTP email.
 * Rate limited: 5 per hour per email.
 */

import type { Context } from 'hono';
import type { z } from 'zod';
import type { SignupSchema } from '@/contracts/api.contract';
import { created, validationError } from '@/lib/response';
import { createAuthService } from '@/services/auth.service';

export async function signupHandler(c: Context): Promise<Response> {
	const env = c.env;
	const authService = createAuthService(env);

	// Validated by validateBody middleware
	const validated = (c as any).validated as z.infer<typeof SignupSchema>;

	try {
		const result = await authService.signup(
			validated.email,
			validated.password,
			validated.name || null
		);

		c.res.status = 201;
		return c.json(
			created(
				result,
				'Registration successful. Please verify your email with OTP.'
			)
		);
	} catch (error: any) {
		if (error instanceof Error && error.message.includes('already')) {
			c.res.status = 409;
			return c.json(validationError({ email: ['Email already in use'] }));
		}
		throw error;
	}
}
