/**
 * Integration Tests: Authentication Flow
 *
 * Tests complete user authentication journey:
 * - Signup with OTP verification
 * - Signin with JWT issuance
 * - Refresh token rotation
 * - Logout token revocation
 *
 * Uses Miniflare to simulate Cloudflare Workers environment with real D1 and KV.
 */

import { Miniflare } from 'miniflare';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { AppBindings } from '@/contracts/api.contract';

describe('Authentication Integration Flow', () => {
	let miniflare: Miniflare;
	let env: AppBindings;

	type JsonResponse = { json: () => Promise<unknown> };
	const readJson = async <T = any>(response: JsonResponse): Promise<T> =>
		(await response.json()) as T;

	beforeEach(async () => {
		miniflare = new Miniflare({
			modules: true,
			buildOptions: {
				tsconfig: './tsconfig.json',
			},
			wranglerConfig: {
				name: 'test-worker',
				main: './src/index.ts',
				compatibility_date: '2026-03-12',
				compatibility_flags: ['nodejs_compat'],
				d1Databases: [
					{
						binding: 'AUTH_DB',
						databaseName: 'test-auth-db',
					},
				],
				kvNamespaces: [
					{
						binding: 'RATE_LIMIT_KV',
					},
				],
				vars: {
					JWT_SECRET: 'test-secret-key-32-bytes-long-1234567890',
					ALLOWED_ORIGINS: 'http://localhost:8787',
					NODE_ENV: 'test',
				},
			},
			persisted: false,
		});

		env = miniflare.getBindings() as any;
		// Initialize schema in test D1
		await (env.AUTH_DB as any).exec(
			`CREATE TABLE IF NOT EXISTS users (
				id TEXT PRIMARY KEY,
				email TEXT NOT NULL UNIQUE,
				email_verified BOOLEAN DEFAULT FALSE,
				password_hash TEXT NOT NULL,
				name TEXT,
				avatar_url TEXT,
				created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
				updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
			);
			CREATE TABLE IF NOT EXISTS otp_codes (
				id TEXT PRIMARY KEY,
				email TEXT NOT NULL,
				code TEXT NOT NULL,
				purpose TEXT DEFAULT 'email_verify',
				expires_at DATETIME NOT NULL,
				used_at DATETIME,
				created_at DATETIME DEFAULT CURRENT_TIMESTAMP
			);
			CREATE TABLE IF NOT EXISTS refresh_tokens (
				id TEXT PRIMARY KEY,
				user_id TEXT NOT NULL,
				token_hash TEXT NOT NULL,
				expires_at DATETIME NOT NULL,
				revoked_at DATETIME,
				created_at DATETIME DEFAULT CURRENT_TIMESTAMP
			);`
		);
	});

	afterEach(async () => {
		await miniflare.dispose();
	});

	describe('POST /api/auth/signup', () => {
		it('should create user and return tokens', async () => {
			const response = await miniflare.dispatchFetch(
				'http://localhost/api/auth/signup',
				{
					method: 'POST',
					headers: { 'Content-Type': 'application/json' },
					body: JSON.stringify({
						email: 'test@example.com',
						password: 'TestPass123!',
						name: 'Test User',
					}),
				}
			);

			expect(response.status).toBe(201);
			const data = await readJson(response);

			expect(data).toHaveProperty('success', true);
			expect(data).toHaveProperty('code', 201);
			expect(data.data).toHaveProperty('user');
			expect(data.data.user).toHaveProperty('id');
			expect(data.data.user.email).toBe('test@example.com');
			expect(data.data.tokens).toHaveProperty('access_token');
			expect(data.data.tokens).toHaveProperty('refresh_token');
			expect(data.data.tokens.expires_in).toBe(900);

			// Verify user was created in DB
			const db = env.AUTH_DB;
			const user = (await db
				.prepare('SELECT * FROM users WHERE email = ?')
				.bind('test@example.com')
				.first()) as { email_verified: number | boolean } | null;
			expect(user).not.toBeNull();
			expect(user?.email_verified).toBe(false);
		});

		it('should reject duplicate email', async () => {
			// First signup
			await miniflare.dispatchFetch('http://localhost/api/auth/signup', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({
					email: 'test@example.com',
					password: 'TestPass123!',
				}),
			});

			// Second signup with same email
			const response = await miniflare.dispatchFetch(
				'http://localhost/api/auth/signup',
				{
					method: 'POST',
					headers: { 'Content-Type': 'application/json' },
					body: JSON.stringify({
						email: 'test@example.com',
						password: 'AnotherPass123!',
					}),
				}
			);

			expect(response.status).toBe(422);
			const data = await readJson(response);
			expect(data.success).toBe(false);
			expect(data.code).toBe('VALIDATION_ERROR');
		});
	});

	describe('POST /api/auth/verify-otp', () => {
		it('should verify OTP and mark email as verified', async () => {
			// Signup first to get OTP
			const signupRes = await miniflare.dispatchFetch(
				'http://localhost/api/auth/signup',
				{
					method: 'POST',
					headers: { 'Content-Type': 'application/json' },
					body: JSON.stringify({
						email: 'verify@example.com',
						password: 'TestPass123!',
					}),
				}
			);
			expect(signupRes.status).toBe(201);

			// Get OTP from DB (simulate email capture)
			const db = env.AUTH_DB;
			const otpRecord = (await db
				.prepare(
					'SELECT code FROM otp_codes WHERE email = ? AND used_at IS NULL'
				)
				.bind('verify@example.com')
				.first()) as { code: string } | null;
			expect(otpRecord).not.toBeNull();

			// Verify OTP
			const verifyRes = await miniflare.dispatchFetch(
				'http://localhost/api/auth/verify-otp',
				{
					method: 'POST',
					headers: { 'Content-Type': 'application/json' },
					body: JSON.stringify({
						email: 'verify@example.com',
						otp: otpRecord?.code ?? '',
					}),
				}
			);

			expect(verifyRes.status).toBe(200);
			const verifyData = await readJson(verifyRes);
			expect(verifyData.success).toBe(true);

			// Check email_verified flag
			const user = (await db
				.prepare('SELECT email_verified FROM users WHERE email = ?')
				.bind('verify@example.com')
				.first()) as { email_verified: number | boolean } | null;
			expect(user?.email_verified).toBe(true);
		});
	});

	describe('POST /api/auth/signin', () => {
		beforeEach(async () => {
			// Create verified user for signin tests
			const db = env.AUTH_DB;
			const { hashPassword } = await import('@/lib/bcrypt');
			const passwordHash = await hashPassword('TestPass123!');

			await db
				.prepare(
					`INSERT INTO users (id, email, email_verified, password_hash, name, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, datetime('now'), datetime('now'))`
				)
				.bind('user-123', 'signin@example.com', true, passwordHash, 'Test User')
				.run();
		});

		it('should sign in with correct credentials', async () => {
			const response = await miniflare.dispatchFetch(
				'http://localhost/api/auth/signin',
				{
					method: 'POST',
					headers: { 'Content-Type': 'application/json' },
					body: JSON.stringify({
						email: 'signin@example.com',
						password: 'TestPass123!',
					}),
				}
			);

			expect(response.status).toBe(200);
			const data = await readJson(response);
			expect(data.success).toBe(true);
			expect(data.data).toHaveProperty('user');
			expect(data.data.tokens).toHaveProperty('access_token');
			expect(data.data.tokens).toHaveProperty('refresh_token');
		});

		it('should reject unverified email', async () => {
			// Create unverified user
			const db = env.AUTH_DB;
			const { hashPassword } = await import('@/lib/bcrypt');
			const passwordHash = await hashPassword('TestPass123!');
			await db
				.prepare(
					`INSERT INTO users (id, email, email_verified, password_hash, created_at, updated_at)
           VALUES (?, ?, ?, ?, datetime('now'), datetime('now'))`
				)
				.bind('user-unverified', 'unverified@example.com', false, passwordHash)
				.run();

			const response = await miniflare.dispatchFetch(
				'http://localhost/api/auth/signin',
				{
					method: 'POST',
					headers: { 'Content-Type': 'application/json' },
					body: JSON.stringify({
						email: 'unverified@example.com',
						password: 'TestPass123!',
					}),
				}
			);

			expect(response.status).toBe(403);
			const data = await readJson(response);
			expect(data.code).toBe('EMAIL_NOT_VERIFIED');
		});
	});

	describe('POST /api/auth/refresh', () => {
		it('should refresh access token with valid refresh token', async () => {
			// Sign in to get refresh token
			const signinRes = await miniflare.dispatchFetch(
				'http://localhost/api/auth/signin',
				{
					method: 'POST',
					headers: { 'Content-Type': 'application/json' },
					body: JSON.stringify({
						email: 'signin@example.com',
						password: 'TestPass123!',
					}),
				}
			);
			const signinData = await readJson<any>(signinRes);
			const { refresh_token } = signinData.data.tokens as {
				refresh_token: string;
			};

			// Refresh
			const refreshRes = await miniflare.dispatchFetch(
				'http://localhost/api/auth/refresh',
				{
					method: 'POST',
					headers: { 'Content-Type': 'application/json' },
					body: JSON.stringify({ refresh_token }),
				}
			);

			expect(refreshRes.status).toBe(200);
			const data = await readJson(refreshRes);
			expect(data.success).toBe(true);
			expect(data.data.tokens).toHaveProperty('access_token');
			expect(data.data.tokens).toHaveProperty('refresh_token');
			// Old refresh token should be revoked
		});
	});

	describe('POST /api/auth/logout', () => {
		it('should revoke refresh token', async () => {
			// Sign in to get refresh token
			const signinRes = await miniflare.dispatchFetch(
				'http://localhost/api/auth/signin',
				{
					method: 'POST',
					headers: { 'Content-Type': 'application/json' },
					body: JSON.stringify({
						email: 'signin@example.com',
						password: 'TestPass123!',
					}),
				}
			);
			const signinData = await readJson<any>(signinRes);
			const { refresh_token } = signinData.data.tokens as {
				refresh_token: string;
			};

			// Logout
			const logoutRes = await miniflare.dispatchFetch(
				'http://localhost/api/auth/logout',
				{
					method: 'POST',
					headers: { 'Content-Type': 'application/json' },
					body: JSON.stringify({ refresh_token }),
				}
			);

			expect(logoutRes.status).toBe(204);

			// Try to refresh with revoked token (should fail)
			const refreshRes = await miniflare.dispatchFetch(
				'http://localhost/api/auth/refresh',
				{
					method: 'POST',
					headers: { 'Content-Type': 'application/json' },
					body: JSON.stringify({ refresh_token }),
				}
			);

			expect(refreshRes.status).toBe(401);
		});
	});
});
