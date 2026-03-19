/**
 * POST /api/auth/signin
 *
 * Authenticates user and returns JWT tokens.
 */

import type { Context } from 'hono';
import type { z } from 'zod';
import type { SigninSchema } from '@/contracts/api.contract';
import { success } from '@/lib/response';
import { createAuthService } from '@/services/auth.service';

export async function signinHandler(c: Context): Promise<Response> {
	const authService = createAuthService(c.env);
	const validated = (c as any).validated as z.infer<typeof SigninSchema>;

	const result = await authService.signin(validated.email, validated.password);

	c.res.status = 200;
	return c.json(success(result, 200, 'Login successful'));
}
