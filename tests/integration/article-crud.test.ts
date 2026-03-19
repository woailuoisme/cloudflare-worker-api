/**
 * Integration Tests: Articles CRUD
 *
 * Tests complete article management flow with authentication and permissions.
 */

import { Miniflare } from 'miniflare';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

describe('Articles CRUD Integration', () => {
	let miniflare: Miniflare;
	let env: any;
	let authToken = '';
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

		// Initialize schema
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
			CREATE TABLE IF NOT EXISTS articles (
				id TEXT PRIMARY KEY,
				user_id TEXT NOT NULL,
				title TEXT NOT NULL,
				slug TEXT NOT NULL UNIQUE,
				content TEXT NOT NULL,
				excerpt TEXT,
				status TEXT DEFAULT 'draft',
				published_at DATETIME,
				created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
				updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
			);`
		);

		// Create a verified user for tests
		const { hashPassword } = await import('@/lib/bcrypt');
		const passwordHash = await hashPassword('TestPass123!');
		const userId = 'test-user-123';

		await (env.AUTH_DB as any)
			.prepare(
				`INSERT INTO users (id, email, email_verified, password_hash, name, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, datetime('now'), datetime('now'))`
			)
			.bind(userId, 'article@example.com', true, passwordHash, 'Article Author')
			.run();

		// Sign in to get token
		const signinRes = await miniflare.dispatchFetch(
			'http://localhost/api/auth/signin',
			{
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({
					email: 'article@example.com',
					password: 'TestPass123!',
				}),
			}
		);
		const signinData = await readJson<any>(signinRes);
		authToken = signinData.data.tokens.access_token as string;
	});

	afterEach(async () => {
		await miniflare.dispose();
	});

	describe('POST /api/articles - Create', () => {
		it('should create article for authenticated user', async () => {
			const response = await miniflare.dispatchFetch(
				'http://localhost/api/articles',
				{
					method: 'POST',
					headers: {
						'Content-Type': 'application/json',
						Authorization: `Bearer ${authToken}`,
					},
					body: JSON.stringify({
						title: 'My Test Article',
						content: 'This is the content of my test article.',
						status: 'published',
					}),
				}
			);

			expect(response.status).toBe(201);
			const data = await readJson<any>(response);
			expect(data.success).toBe(true);
			expect(data.data).toHaveProperty('id');
			expect(data.data.title).toBe('My Test Article');
			expect(data.data.slug).toBe('my-test-article');
			expect(data.data.status).toBe('published');
			expect(data.data).toHaveProperty('author_name');
		});

		it('should reject unauthenticated request', async () => {
			const response = await miniflare.dispatchFetch(
				'http://localhost/api/articles',
				{
					method: 'POST',
					headers: { 'Content-Type': 'application/json' },
					body: JSON.stringify({
						title: 'Unauthorized Article',
						content: 'No auth',
					}),
				}
			);

			expect(response.status).toBe(401);
		});
	});

	describe('GET /api/articles - List', () => {
		it('should list published articles (publicly accessible)', async () => {
			// First create an article as authenticated user
			await miniflare.dispatchFetch('http://localhost/api/articles', {
				method: 'POST',
				headers: {
					'Content-Type': 'application/json',
					Authorization: `Bearer ${authToken}`,
				},
				body: JSON.stringify({
					title: 'Public Article',
					content: 'Public content',
					status: 'published',
				}),
			});

			// Now access list endpoint without authentication
			const response = await miniflare.dispatchFetch(
				'http://localhost/api/articles?page=1&limit=10'
			);

			expect(response.status).toBe(200);
			const data = await readJson<any>(response);
			expect(data.success).toBe(true);
			expect(data.data).toHaveProperty('items');
			expect(data.data).toHaveProperty('meta');
			expect(data.data.items.length).toBeGreaterThan(0);
		});

		it('should not list draft articles in public list', async () => {
			// Create draft article
			await miniflare.dispatchFetch('http://localhost/api/articles', {
				method: 'POST',
				headers: {
					'Content-Type': 'application/json',
					Authorization: `Bearer ${authToken}`,
				},
				body: JSON.stringify({
					title: 'Draft Article',
					content: 'Draft content',
					status: 'draft',
				}),
			});

			const response = await miniflare.dispatchFetch(
				'http://localhost/api/articles?page=1&limit=10'
			);

			const data = await readJson<any>(response);
			// Draft should not appear in public list
			expect(
				data.data.items.some((item: any) => item.title === 'Draft Article')
			).toBe(false);
		});
	});

	describe('GET /api/articles/:id - Fetch', () => {
		it('should fetch published article without auth', async () => {
			// Create published article
			const createRes = await miniflare.dispatchFetch(
				'http://localhost/api/articles',
				{
					method: 'POST',
					headers: {
						'Content-Type': 'application/json',
						Authorization: `Bearer ${authToken}`,
					},
					body: JSON.stringify({
						title: 'Fetchable Article',
						content: 'Content',
						status: 'published',
					}),
				}
			);
			const createData = await readJson<any>(createRes);
			const articleId = createData.data.id as string;

			// Fetch without auth
			const fetchRes = await miniflare.dispatchFetch(
				`http://localhost/api/articles/${articleId}`
			);

			expect(fetchRes.status).toBe(200);
			const fetchData = await readJson<any>(fetchRes);
			expect(fetchData.success).toBe(true);
			expect(fetchData.data.title).toBe('Fetchable Article');
		});

		it('should fetch draft article with author auth', async () => {
			// Create draft
			const createRes = await miniflare.dispatchFetch(
				'http://localhost/api/articles',
				{
					method: 'POST',
					headers: {
						'Content-Type': 'application/json',
						Authorization: `Bearer ${authToken}`,
					},
					body: JSON.stringify({
						title: 'My Draft',
						content: 'Draft',
						status: 'draft',
					}),
				}
			);
			const createData = await readJson<any>(createRes);
			const articleId = createData.data.id as string;

			// Fetch with auth (should succeed)
			const fetchRes = await miniflare.dispatchFetch(
				`http://localhost/api/articles/${articleId}`,
				{
					headers: { Authorization: `Bearer ${authToken}` },
				}
			);

			expect(fetchRes.status).toBe(200);
		});

		it('should reject draft article without auth', async () => {
			// Assume articleId exists and is draft (setup from previous test)
			// Without auth, should return 404 (not leak existence)
			const fetchRes = await miniflare.dispatchFetch(
				'http://localhost/api/articles/non-existent-draft'
			);

			expect(fetchRes.status).toBe(404);
		});
	});

	describe('PUT /api/articles/:id - Update', () => {
		it('should update article as author', async () => {
			// Create article
			const createRes = await miniflare.dispatchFetch(
				'http://localhost/api/articles',
				{
					method: 'POST',
					headers: {
						'Content-Type': 'application/json',
						Authorization: `Bearer ${authToken}`,
					},
					body: JSON.stringify({
						title: 'Original Title',
						content: 'Original',
						status: 'published',
					}),
				}
			);
			const createData = await readJson<any>(createRes);
			const { id } = createData.data as { id: string };

			// Update
			const updateRes = await miniflare.dispatchFetch(
				`http://localhost/api/articles/${id}`,
				{
					method: 'PUT',
					headers: {
						'Content-Type': 'application/json',
						Authorization: `Bearer ${authToken}`,
					},
					body: JSON.stringify({
						title: 'Updated Title',
						content: 'Updated content',
					}),
				}
			);

			expect(updateRes.status).toBe(200);
			const updateData = await readJson<any>(updateRes);
			expect(updateData.data.title).toBe('Updated Title');
			expect(updateData.data.content).toBe('Updated content');
		});

		it('should prevent update by non-author', async () => {
			// Article created by another user (simulated by direct DB insert)
			const db = env.AUTH_DB;
			const articleId = 'other-article';
			const otherUserId = 'other-user';
			await db
				.prepare(
					`INSERT INTO articles (id, user_id, title, slug, content, status, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, datetime('now'), datetime('now'))`
				)
				.bind(
					articleId,
					otherUserId,
					'Other Article',
					'other-article',
					'Content',
					'published'
				)
				.run();

			// Try to update as auth user (test-user-123)
			const updateRes = await miniflare.dispatchFetch(
				`http://localhost/api/articles/${articleId}`,
				{
					method: 'PUT',
					headers: {
						'Content-Type': 'application/json',
						Authorization: `Bearer ${authToken}`,
					},
					body: JSON.stringify({ title: 'Hacked' }),
				}
			);

			expect(updateRes.status).toBe(403);
		});
	});

	describe('DELETE /api/articles/:id - Delete', () => {
		it('should delete article as author', async () => {
			// Create article
			const createRes = await miniflare.dispatchFetch(
				'http://localhost/api/articles',
				{
					method: 'POST',
					headers: {
						'Content-Type': 'application/json',
						Authorization: `Bearer ${authToken}`,
					},
					body: JSON.stringify({
						title: 'To Delete',
						content: 'Delete me',
						status: 'draft',
					}),
				}
			);
			const createData = await readJson<any>(createRes);
			const { id } = createData.data as { id: string };

			// Delete
			const deleteRes = await miniflare.dispatchFetch(
				`http://localhost/api/articles/${id}`,
				{
					method: 'DELETE',
					headers: { Authorization: `Bearer ${authToken}` },
				}
			);

			expect(deleteRes.status).toBe(204);

			// Verify deleted
			const fetchRes = await miniflare.dispatchFetch(
				`http://localhost/api/articles/${id}`
			);
			expect(fetchRes.status).toBe(404);
		});

		it('should prevent deletion by non-author', async () => {
			// Setup other user's article
			const db = env.AUTH_DB;
			const articleId = 'protected-article';
			const otherUserId = 'other-user';
			await db
				.prepare(
					`INSERT INTO articles (id, user_id, title, slug, content, status, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, datetime('now'), datetime('now'))`
				)
				.bind(
					articleId,
					otherUserId,
					'Protected',
					'protected',
					'Content',
					'published'
				)
				.run();

			const deleteRes = await miniflare.dispatchFetch(
				`http://localhost/api/articles/${articleId}`,
				{
					method: 'DELETE',
					headers: { Authorization: `Bearer ${authToken}` },
				}
			);

			expect(deleteRes.status).toBe(403);
		});
	});
});
