/**
 * POST /api/auth/refresh
 *
 * Issues new access token and refresh token using a valid refresh token.
 */

import type { Context } from 'hono';
import type { z } from 'zod';
import type { RefreshTokenSchema } from '@/contracts/api.contract';
import { success } from '@/lib/response';
import { createAuthService } from '@/services/auth.service';

export async function refreshHandler(c: Context): Promise<Response> {
	const authService = createAuthService(c.env);
	const validated = (c as any).validated as z.infer<typeof RefreshTokenSchema>;

	const result = await authService.refreshAccessToken(validated.refresh_token);

	c.res.status = 200;
	return c.json(success(result, 200, 'Token refreshed'));
}
