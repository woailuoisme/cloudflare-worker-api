/**
 * POST /api/auth/logout
 *
 * Revokes the refresh token.
 */

import type { Context } from 'hono';
import type { z } from 'zod';
import type { LogoutSchema } from '@/contracts/api.contract';
import { success as success204 } from '@/lib/response';
import { createAuthService } from '@/services/auth.service';

export async function logoutHandler(c: Context): Promise<Response> {
	const authService = createAuthService(c.env);
	const validated = (c as any).validated as z.infer<typeof LogoutSchema>;

	await authService.logout(validated.refresh_token);

	c.res.status = 204;
	return c.json(success204({}, 204, 'Logged out successfully'));
}
