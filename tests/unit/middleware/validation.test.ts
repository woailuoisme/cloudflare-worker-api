/**
 * @vitest
 */

import type { Context } from 'hono';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { validateBody, validateQuery } from '@/middleware/validation';

// Helper to create mock context
function createContext(body?: any, query?: Record<string, string>): Context {
	return {
		req: {
			json: async () => body || {},
			query: () => query || {},
			param: () => ({}),
		},
		res: {
			headers: new Headers(),
			status: 200,
		},
		json: async (data: any, status?: number) =>
			Promise.resolve({ status, data }),
	} as unknown as Context;
}

const TestSchema = z.object({
	email: z.string().email(),
	password: z.string().min(8),
	name: z.string().optional(),
});

describe('Validation Middleware', () => {
	describe('validateBody', () => {
		it('should pass valid data', async () => {
			const middleware = validateBody(TestSchema);
			const c = createContext({
				email: 'test@example.com',
				password: 'Pass123!',
			});
			let called = false;
			await middleware(c, async () => {
				called = true;
				expect((c as any).validated).toEqual({
					email: 'test@example.com',
					password: 'Pass123!',
				});
			});
			expect(called).toBe(true);
		});

		it('should reject invalid email', async () => {
			const middleware = validateBody(TestSchema);
			const c = createContext({ email: 'invalid', password: 'Pass123!' });
			await middleware(c, async () => {});
			expect((c as any).res.status).toBe(422);
		});

		it('should handle parsing error', async () => {
			const middleware = validateBody(TestSchema);
			const c = createContext();
			(c as any).req.json = async () => {
				throw new Error('Invalid JSON');
			};
			await middleware(c, async () => {});
			expect((c as any).res.status).toBe(400);
		});
	});

	describe('validateQuery', () => {
		const QuerySchema = z.object({
			page: z.string().transform(Number).optional(),
			limit: z.string().transform(Number).optional(),
		});

		it('should pass valid query params', async () => {
			const middleware = validateQuery(QuerySchema);
			const c = createContext(undefined, { page: '1', limit: '10' });
			let called = false;
			await middleware(c, async () => {
				called = true;
				expect((c as any).validated).toEqual({ page: 1, limit: 10 });
			});
			expect(called).toBe(true);
		});
	});
});
