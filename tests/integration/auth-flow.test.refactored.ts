/**
 * Integration Tests: Authentication Flow (Refactored)
 *
 * Tests complete user authentication journey using improved test helpers.
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { WorkerTestClient, createWorker } from '../helpers/create-worker';
import { assertSuccessResponse, assertErrorResponse, assertPaginatedResponse } from '../helpers/assertions';
import { clearDatabase, seedVerifiedUser, seedOTP } from '../helpers/seed';

describe('Authentication Integration Flow (Refactored)', () => {
	let client: WorkerTestClient;
	let env: any;

	beforeEach(async () => {
		client = await createWorker();
		// Get the underlying Miniflare instance
		env = (client as any).miniflare.getBindings();
		await clearDatabase(env);
	});

	afterEach(async () => {
		await client.dispose();
	});

	describe('POST /api/auth/signup', () => {
		it('should create user and return success response', async () => {
			const response = await client.post('/api/auth/signup', {
				email: 'test@example.com',
				password: 'TestPass123!',
				name: 'Test User',
			});

			const data = await client.json(response);

			assertSuccessResponse(data, {
				user: expect.objectContaining({
					email: 'test@example.com',
					email_verified: false,
				}),
				tokens: expect.objectContaining({
					access_token: expect.any(String),
					refresh_token: expect.any(String),
					expires_in: 900,
				}),
			});

			expect(response.status).toBe(201);
		});

		it('should reject duplicate email', async () => {
			await client.post('/api/auth/signup', {
				email: 'test@example.com',
				password: 'TestPass123!',
			});

			const response = await client.post('/api/auth/signup', {
				email: 'test@example.com',
				password: 'AnotherPass123!',
			});

			const data = await client.json(response);
			assertErrorResponse(data, 422);
		});

		it('should validate email and password format', async () => {
			const response = await client.post('/api/auth/signup', {
				email: 'invalid-email',
				password: '123',
			});

			const data = await client.json(response);
			assertValidationError(data);
			expect(response.status).toBe(422);
		});
	});

	describe('POST /api/auth/verify-otp', () => {
		it('should verify OTP and mark email as verified', async () => {
			// Signup
			await client.post('/api/auth/signup', {
				email: 'verify@example.com',
				password: 'TestPass123!',
			});

			// Get OTP from DB
			const { code } = await seedOTP(env, 'verify@example.com', 'email_verify');

			// Verify OTP
			const response = await client.post('/api/auth/verify-otp', {
				email: 'verify@example.com',
				otp: code,
			});

			const data = await client.json(response);
			assertSuccessResponse(data);

			// Check user is verified
			const user = await env.AUTH_DB
				.prepare('SELECT email_verified FROM users WHERE email = ?')
				.bind('verify@example.com')
				.first();

			expect(user.email_verified).toBe(true);
		});

		it('should reject invalid OTP', async () => {
			const response = await client.post('/api/auth/verify-otp', {
				email: 'verify@example.com',
				otp: '000000',
			});

			const data = await client.json(response);
			assertErrorResponse(data, 400, 'INVALID_OTP');
		});
	});

	describe('POST /api/auth/signin', () => {
		beforeEach(async () => {
			await seedVerifiedUser(env, {
				email: 'signin@example.com',
				password: 'TestPass123!',
			});
		});

		it('should sign in with correct credentials', async () => {
			const response = await client.post('/api/auth/signin', {
				email: 'signin@example.com',
				password: 'TestPass123!',
			});

			const data = await client.json(response);
			assertSuccessResponse(data, {
				user: expect.objectContaining({
					email: 'signin@example.com',
				}),
				tokens: expect.objectContaining({
					access_token: expect.any(String),
					refresh_token: expect.any(String),
				}),
			});

			expect(response.status).toBe(200);
		});

		it('should reject incorrect password', async () => {
			const response = await client.post('/api/auth/signin', {
				email: 'signin@example.com',
				password: 'WrongPassword123!',
			});

			const data = await client.json(response);
			assertErrorResponse(data, 401, 'INVALID_CREDENTIALS');
		});

		it('should reject unverified email', async () => {
			// Create unverified user
			await env.AUTH_DB.prepare(
				`INSERT INTO users (id, email, email_verified, password_hash, created_at, updated_at)
         VALUES (?, ?, ?, ?, datetime('now'), datetime('now'))`
			)
				.bind(
					'unverified-user',
					'unverified@example.com',
					false,
					'$2a$11$hashedpasswordhere' // Mock hash
				)
				.run();

			const response = await client.post('/api/auth/signin', {
				email: 'unverified@example.com',
				password: 'TestPass123!',
			});

			const data = await client.json(response);
			assertErrorResponse(data, 403, 'EMAIL_NOT_VERIFIED');
		});
	});

	describe('POST /api/auth/refresh', () => {
		it('should refresh access token with valid refresh token', async () => {
			// Sign in to get tokens
			const signinRes = await client.post('/api/auth/signin', {
				email: 'signin@example.com',
				password: 'TestPass123!',
			});
			const { refresh_token } = (await client.json(signinRes)).data.tokens;

			// Refresh
			const refreshRes = await client.post('/api/auth/refresh', {
				refresh_token,
			});

			const data = await client.json(refreshRes);
			assertSuccessResponse(data, {
				tokens: expect.objectContaining({
					access_token: expect.any(String),
					refresh_token: expect.any(String),
				}),
			});

			expect(refreshRes.status).toBe(200);
		});

		it('should reject invalid refresh token', async () => {
			const response = await client.post('/api/auth/refresh', {
				refresh_token: 'invalid-token',
			});

			const data = await client.json(response);
			assertErrorResponse(data, 401);
		});
	});

	describe('POST /api/auth/logout', () => {
		it('should revoke refresh token', async () => {
			// Sign in
			const signinRes = await client.post('/api/auth/signin', {
				email: 'signin@example.com',
				password: 'TestPass123!',
			});
			const { refresh_token } = (await client.json(signinRes)).data.tokens;

			// Logout
			const logoutRes = await client.post('/api/auth/logout', {
				refresh_token,
			});

			expect(logoutRes.status).toBe(204);

			// Try to refresh with revoked token
			const refreshRes = await client.post('/api/auth/refresh', {
				refresh_token,
			});

			const data = await client.json(refreshRes);
			assertErrorResponse(data, 401, 'TOKEN_REVOKED');
		});
	});
});

describe('Articles API', () => {
	let client: WorkerTestClient;
	let env: any;
	let user: { id: string; email: string; password: string };
	let accessToken: string;

	beforeEach(async () => {
		client = await createWorker();
		env = (client as any).miniflare.getBindings();
		await clearDatabase(env);

		// Create and sign in user
		user = await seedVerifiedUser(env);
		const signinRes = await client.post('/api/auth/signin', {
			email: user.email,
			password: user.password,
		});
		accessToken = (await client.json(signinRes)).data.tokens.access_token;
	});

	afterEach(async () => {
		await client.dispose();
	});

	describe('GET /api/articles', () => {
		it('should return paginated list of published articles for unauthenticated user', async () => {
			// Seed some published articles
			await seedArticle(env, { status: 'published' });
			await seedArticle(env, { status: 'published' });
			await seedArticle(env, { status: 'draft' }); // Should not appear

			const response = await client.get('/api/articles');
			const data = await client.json(response);

			assertPaginatedResponse(data, 2); // Only published articles
		});
	});

	describe('POST /api/articles', () => {
		it('should create article for authenticated user', async () => {
			const response = await client.post(
				'/api/articles',
				{
					title: 'Test Article',
					content: 'This is test content.',
					status: 'draft',
				},
				{
					headers: {
						Authorization: `Bearer ${accessToken}`,
					},
				}
			);

			const data = await client.json(response);
			assertSuccessResponse(data, {
				article: expect.objectContaining({
					title: 'Test Article',
					slug: expect.stringMatching(/test-article/),
					status: 'draft',
					user_id: user.id,
				}),
			});

			expect(response.status).toBe(201);
		});

		it('should reject unauthenticated request', async () => {
			const response = await client.post('/api/articles', {
				title: 'Test Article',
				content: 'Content',
			});

			const data = await client.json(response);
			assertErrorResponse(data, 401);
		});
	});

	describe('GET /api/articles/:id', () => {
		it('should return article by id', async () => {
			const article = await seedArticle(env, { status: 'published' });

			const response = await client.get(`/api/articles/${article.id}`);
			const data = await client.json(response);

			assertSuccessResponse(data, {
				article: expect.objectContaining({
					id: article.id,
					title: article.title,
				}),
			});
		});

		it('should return 404 for non-existent article', async () => {
			const response = await client.get('/api/articles/non-existent-id');
			const data = await client.json(response);

			assertErrorResponse(data, 404);
		});
	});

	describe('PUT /api/articles/:id', () => {
		it('should update article for author', async () => {
			const article = await seedArticle(env, { status: 'draft' });

			const response = await client.put(
				`/api/articles/${article.id}`,
				{
					title: 'Updated Title',
					content: 'Updated content.',
				},
				{
					headers: {
						Authorization: `Bearer ${accessToken}`,
					},
				}
			);

			const data = await client.json(response);
			assertSuccessResponse(data, {
				article: expect.objectContaining({
					title: 'Updated Title',
					content: 'Updated content.',
				}),
			});
		});
	});

	describe('DELETE /api/articles/:id', () => {
		it('should delete article for author', async () => {
			const article = await seedArticle(env, { status: 'draft' });

			const response = await client.delete(`/api/articles/${article.id}`, {
				headers: {
					Authorization: `Bearer ${accessToken}`,
				},
			});

			expect(response.status).toBe(204);

			// Verify deleted
			const getResponse = await client.get(`/api/articles/${article.id}`);
			const data = await client.json(getResponse);
			assertErrorResponse(data, 404);
		});
	});
});

describe('Profile API', () => {
	let client: WorkerTestClient;
	let env: any;
	let user: { id: string; email: string; password: string };
	let accessToken: string;

	beforeEach(async () => {
		client = await createWorker();
		env = (client as any).miniflare.getBindings();
		await clearDatabase(env);

		user = await seedVerifiedUser(env);
		const signinRes = await client.post('/api/auth/signin', {
			email: user.email,
			password: user.password,
		});
		accessToken = (await client.json(signinRes)).data.tokens.access_token;
	});

	afterEach(async () => {
		await client.dispose();
	});

	describe('GET /api/me', () => {
		it('should return current user profile', async () => {
			const response = await client.get('/api/me', {
				headers: {
					Authorization: `Bearer ${accessToken}`,
				},
			});

			const data = await client.json(response);
			assertSuccessResponse(data, {
				user: expect.objectContaining({
					id: user.id,
					email: user.email,
					name: user.name,
				}),
			});

			// Ensure no password_hash in response
			expect(data.data.user).not.toHaveProperty('password_hash');
		});

		it('should reject unauthenticated request', async () => {
			const response = await client.get('/api/me');
			const data = await client.json(response);
			assertErrorResponse(data, 401);
		});
	});

	describe('PUT /api/me', () => {
		it('should update user profile', async () => {
			const response = await client.put(
				'/api/me',
				{
					name: 'Updated Name',
					avatar_url: 'https://example.com/avatar.jpg',
				},
				{
					headers: {
						Authorization: `Bearer ${accessToken}`,
					},
				}
			);

			const data = await client.json(response);
			assertSuccessResponse(data, {
				user: expect.objectContaining({
					name: 'Updated Name',
					avatar_url: 'https://example.com/avatar.jpg',
				}),
			});
		});
	});
});
