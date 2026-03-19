/**
 * @vitest
 */

import type { Context } from 'hono';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { auth, optionalAuth } from '@/middleware/auth';

// Mock JWT verify
vi.mock('@/lib/jwt', async () => {
	const actual = await vi.importActual('@/lib/jwt');
	return {
		...actual,
		verifyAccessToken: vi.fn(),
	};
});

describe('Auth Middleware', () => {
	let c: Context;

	beforeEach(() => {
		c = {
			req: { header: vi.fn(), path: '/test' },
			res: { headers: new Headers(), status: 200 },
			env: { JWT_SECRET: 'test-secret' },
		} as unknown as Context;
	});

	describe('auth', () => {
		it('should attach payload on valid token', async () => {
			const verify = await import('@/lib/jwt').then((m) => m.verifyAccessToken);
			(verify as any).mockResolvedValue({
				sub: 'user-123',
				email: 'test@example.com',
				iat: 1,
				exp: 9999999999,
			});

			(c as any).req.header = (name: string) =>
				name === 'Authorization' ? 'Bearer valid-token' : null;

			await auth(c, async () => {});
			expect((c.req as any).auth).toEqual({
				sub: 'user-123',
				email: 'test@example.com',
				iat: 1,
				exp: 9999999999,
			});
		});

		it('should reject missing Authorization header', async () => {
			(c as any).req.header = () => null;
			await auth(c, async () => {});
			expect((c as any).res.status).toBe(401);
		});

		it('should reject invalid Bearer token', async () => {
			(c as any).req.header = () => 'InvalidHeader token';
			await auth(c, async () => {});
			expect((c as any).res.status).toBe(401);
		});

		it('should reject expired token', async () => {
			const verify = await import('@/lib/jwt').then((m) => m.verifyAccessToken);
			(verify as any).mockResolvedValue({
				sub: 'user-123',
				email: 'test@example.com',
				iat: 1,
				exp: 1,
			});

			(c as any).req.header = () => 'Bearer expired-token';
			await auth(c, async () => {});
			expect((c as any).res.status).toBe(401);
		});
	});

	describe('optionalAuth', () => {
		it('should continue without auth on failure', async () => {
			(c as any).req.header = () => null;
			let nextCalled = false;
			await optionalAuth(c, async () => {
				nextCalled = true;
			});
			expect(nextCalled).toBe(true);
			expect((c as any).req.auth).toBeUndefined();
		});
	});
});
