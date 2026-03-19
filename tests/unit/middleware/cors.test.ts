/**
 * @vitest
 */

import type { Context } from 'hono';
import { describe, expect, it } from 'vitest';
import { cors } from '@/middleware/cors';

function createContext(method = 'GET', origin?: string): Context {
	const reqHeaders = new Headers(origin ? { Origin: origin } : {});
	const req = {
		method,
		header: (name: string) => reqHeaders.get(name),
	};
	const res = {
		headers: new Headers(),
		status: 200,
		send: async () => {},
	};
	return { req, res } as unknown as Context;
}

describe('CORS Middleware', () => {
	describe('basic CORS', () => {
		it('should allow origin from allowed list', async () => {
			const middleware = cors({ allowedOrigins: ['http://localhost:3000'] });
			const c = createContext('GET', 'http://localhost:3000');

			await middleware(c, async () => {});
			expect(c.res.headers.get('Access-Control-Allow-Origin')).toBe(
				'http://localhost:3000'
			);
		});

		it('should not set header for non-allowed origin', async () => {
			const middleware = cors({ allowedOrigins: ['http://localhost:3000'] });
			const c = createContext('GET', 'http://evil.com');

			await middleware(c, async () => {});
			expect(c.res.headers.get('Access-Control-Allow-Origin')).toBeNull();
		});
	});

	describe('preflight', () => {
		it('should respond to OPTIONS with correct headers', async () => {
			const middleware = cors({ allowedOrigins: ['http://localhost:3000'] });
			const c = createContext('OPTIONS', 'http://localhost:3000');

			await middleware(c, async () => {});
			expect(c.res.status).toBe(204);
			expect(c.res.headers.get('Access-Control-Allow-Methods')).toContain(
				'GET'
			);
			expect(c.res.headers.get('Access-Control-Allow-Headers')).toContain(
				'Content-Type'
			);
		});

		it('should return 204 without calling next for preflight', async () => {
			const middleware = cors({ allowedOrigins: ['http://localhost:3000'] });
			const c = createContext('OPTIONS', 'http://localhost:3000');

			let nextCalled = false;
			await middleware(c, async () => {
				nextCalled = true;
			});
			expect(nextCalled).toBe(false);
			expect(c.res.status).toBe(204);
		});
	});
});
