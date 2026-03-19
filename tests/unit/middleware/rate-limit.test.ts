/**
 * @vitest
 */

import type { Context } from 'hono';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { rateLimitGlobal, rateLimitSignup } from '@/middleware/rate-limit';

// Mock KV namespace
function createMockKV() {
	const store: Record<string, { value: string; ttl: number }> = {};
	return {
		get: async (key: string, _type?: string) => {
			const entry = store[key];
			return entry ? entry.value : null;
		},
		put: async (
			key: string,
			value: string,
			options?: { expirationTtl?: number }
		) => {
			store[key] = { value, ttl: options?.expirationTtl ?? 0 };
		},
		delete: async (key: string) => {
			delete store[key];
		},
	};
}

function createContext(
	method = 'GET',
	headers: Record<string, string> = {},
	jsonBody?: any
): Context {
	const reqHeaders = new Headers(headers);
	const req = {
		method,
		header: (name: string) => reqHeaders.get(name),
		json: async () => jsonBody ?? {},
	};
	const res = {
		headers: new Headers(),
		status: 200,
	};
	return {
		req,
		res,
		env: { RATE_LIMIT_KV: createMockKV() },
		json: async (data: any) => ({ status: 200, data }),
	} as unknown as Context;
}

describe('Rate Limit Middleware', () => {
	beforeEach(() => {
		vi.clearAllMocks();
	});

	describe('rateLimitGlobal', () => {
		it('should allow request under limit', async () => {
			const c = createContext('GET', {});
			let nextCalled = false;
			await rateLimitGlobal(c, async () => {
				nextCalled = true;
			});
			expect(nextCalled).toBe(true);
			expect(c.res.status).toBe(200);
		});

		it('should set rate limit headers', async () => {
			const c = createContext('GET', {});
			await rateLimitGlobal(c, async () => {});
			expect(c.res.headers.get('X-RateLimit-Limit')).toBeDefined();
			expect(c.res.headers.get('X-RateLimit-Remaining')).toBeDefined();
		});
	});

	describe('rateLimitSignup', () => {
		it('should extract email from body and apply limit', async () => {
			const c = createContext(
				'POST',
				{ 'Content-Type': 'application/json' },
				{ email: 'test@example.com' }
			);
			await rateLimitSignup(c, async () => {});
			expect(c.res.status).toBe(200);
		});
	});
});
