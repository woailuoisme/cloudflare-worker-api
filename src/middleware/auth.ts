/**
 * Authentication Middleware
 *
 * Validates JWT access token from Authorization header.
 * Attaches user payload to c.req.auth for downstream endpoints.
 *
 * Expected header: Authorization: Bearer <access_token>
 */

import type { Context, Next } from 'hono';
import type { AppEnv } from '@/contracts/api.contract';
import { InvalidTokenError, TokenExpiredError } from '@/lib/errors';
import { verifyAccessToken } from '@/lib/jwt';
import { extractTraceId, info as logInfo } from '@/lib/logger';

export interface JwtAuthPayload {
	sub: string; // user_id
	email: string;
	iat: number;
	exp: number;
}

/**
 * Auth middleware - requires valid token
 */
export async function auth(c: Context, next: Next): Promise<void> {
	const traceId = extractTraceId(c.req.headers);
	const env = c.env as AppEnv;

	try {
		const authHeader = c.req.header('Authorization');
		if (!authHeader) {
			throw new InvalidTokenError('Missing Authorization header');
		}

		const [scheme, token] = authHeader.split(' ');
		if (scheme !== 'Bearer' || !token) {
			throw new InvalidTokenError('Invalid Authorization header format');
		}

		const secret = env.JWT_SECRET;
		const payload = await verifyAccessToken(token, secret);

		// Check expiration explicitly (verifyAccessToken should catch, but double-check)
		const now = Math.floor(Date.now() / 1000);
		if (payload.exp < now) {
			throw new TokenExpiredError();
		}

		// Attach to context
		(c.req as any).auth = payload;

		logInfo('Auth successful', {
			trace_id: traceId,
			user_id: payload.sub,
			endpoint: c.req.path,
		});
		await next();
	} catch (error: any) {
		if (
			error instanceof InvalidTokenError ||
			error instanceof TokenExpiredError
		) {
			logInfo('Auth failed', { trace_id: traceId, reason: error.message });
			c.res.headers.set('Content-Type', 'application/json');
			c.res.status = error.status;
			c.json({
				success: false,
				code: error.code,
				message: error.message,
			});
			return;
		}
		// Re-throw unexpected errors to global error handler
		throw error;
	}
}

/**
 * Optional auth middleware - attaches payload if valid, but doesn't block
 */
export async function optionalAuth(
	c: Context,
	next: Next
): Promise<void> {
	try {
		await auth(c, next);
	} catch (error: any) {
		// Clear any partial auth and continue without authentication
		if (error.status === 401) {
			(c.req as any).auth = undefined;
			await next();
			return;
		}
		throw error;
	}
}
