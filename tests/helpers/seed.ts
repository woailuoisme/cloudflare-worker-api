/**
 * Test Database Seeding
 *
 * Provides utility functions to populate test database with initial data.
 */

import type { AppBindings } from '@/contracts/api.contract';
import {
	articleFactory,
	hashPassword,
	otpFactory,
	refreshTokenFactory,
	userFactory,
} from './factory';

/**
 * Seed a verified user into the database
 */
export async function seedVerifiedUser(
	env: AppBindings,
	overrides?: Partial<{ email: string; password: string; name: string }>
): Promise<{ id: string; email: string; password: string }> {
	const user = userFactory.verified({
		email: overrides?.email,
		password: overrides?.password ?? 'TestPass123!',
		name: overrides?.name,
	});

	const passwordHash = await hashPassword(user.password);

	await env.AUTH_DB.prepare(
		`INSERT INTO users (id, email, email_verified, password_hash, name, avatar_url, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, datetime('now'), datetime('now'))`
	)
		.bind(
			user.id,
			user.email,
			user.email_verified,
			passwordHash,
			user.name,
			user.avatar_url
		)
		.run();

	return {
		id: user.id ?? 'unknown-user',
		email: user.email ?? 'unknown@example.com',
		password: user.password ?? 'TestPass123!',
	};
}

/**
 * Seed multiple verified users
 */
export async function seedUsers(
	env: AppBindings,
	count: number
): Promise<{ id: string; email: string; password: string }[]> {
	const users: { id: string; email: string; password: string }[] = [];

	for (let i = 0; i < count; i++) {
		const user = await seedVerifiedUser(env, {
			email: `user${i + 1}@example.com`,
			name: `Test User ${i + 1}`,
		});
		users.push(user);
	}

	return users;
}

/**
 * Seed an article into the database
 */
export async function seedArticle(
	env: AppBindings,
	overrides?: { user_id?: string; status?: 'draft' | 'published' }
): Promise<any> {
	const userId = overrides?.user_id ?? (await seedVerifiedUser(env)).id;
	const status = overrides?.status ?? 'draft';
	const article = articleFactory.create({
		user_id: userId,
		status,
	});

	await env.AUTH_DB.prepare(
		`INSERT INTO articles (id, user_id, title, slug, content, excerpt, status, published_at, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, datetime('now'), datetime('now'))`
	)
		.bind(
			article.id,
			article.user_id,
			article.title,
			article.slug,
			article.content,
			article.excerpt,
			article.status,
			article.published_at
		)
		.run();

	return article;
}

/**
 * Seed an OTP code into the database
 */
export async function seedOTP(
	env: AppBindings,
	email: string,
	purpose: 'email_verify' | 'password_reset' = 'email_verify'
): Promise<{ code: string }> {
	const otp = otpFactory.create({ email, purpose });

	await env.AUTH_DB.prepare(
		`INSERT INTO otp_codes (id, email, code, purpose, expires_at, used_at, created_at)
       VALUES (?, ?, ?, ?, ?, ?, datetime('now'))`
	)
		.bind(
			otp.id,
			otp.email,
			otp.code,
			otp.purpose,
			otp.expires_at.toISOString(),
			null
		)
		.run();

	return { code: otp.code };
}

/**
 * Seed a refresh token into the database
 */
export async function seedRefreshToken(
	env: AppBindings,
	user_id?: string,
	options?: { expires_in_days?: number; revoked?: boolean }
): Promise<{ token: string; user_id: string }> {
	const userId = user_id ?? (await seedVerifiedUser(env)).id;
	const expiresAt = new Date(
		Date.now() + (options?.expires_in_days ?? 7) * 24 * 60 * 60 * 1000
	);
	const token = refreshTokenFactory.create({
		user_id: userId,
		expires_at: expiresAt,
		revoked_at: options?.revoked ? new Date() : null,
	});

	await env.AUTH_DB.prepare(
		`INSERT INTO refresh_tokens (id, user_id, token_hash, expires_at, revoked_at, created_at)
       VALUES (?, ?, ?, ?, ?, datetime('now'))`
	)
		.bind(
			token.id,
			userId,
			token.token_hash,
			token.expires_at.toISOString(),
			token.revoked_at
		)
		.run();

	return { token: token.token_hash, user_id: userId };
}

/**
 * Clear all test data from database
 */
export async function clearDatabase(env: AppBindings): Promise<void> {
	const tables = ['articles', 'refresh_tokens', 'otp_codes', 'users'];

	for (const table of tables) {
		try {
			await env.AUTH_DB.exec(`DELETE FROM ${table};`);
		} catch (_e) {
			// Table may not exist
		}
	}
}

/**
 * Get count of records in a table
 */
export async function countRecords(
	env: AppBindings,
	table: string
): Promise<number> {
	const result = await env.AUTH_DB.prepare(
		`SELECT COUNT(*) as count FROM ${table};`
	).first();
	// biome-ignore lint/complexity/useLiteralKeys: d1 row uses index signature
	const raw = result?.['count'];
	if (typeof raw === 'number') {
		return raw;
	}
	if (typeof raw === 'string') {
		const parsed = Number(raw);
		return Number.isNaN(parsed) ? 0 : parsed;
	}
	return 0;
}

/**
 * Check if user exists by email
 */
export async function userExists(
	env: AppBindings,
	email: string
): Promise<boolean> {
	const user = await env.AUTH_DB.prepare('SELECT id FROM users WHERE email = ?')
		.bind(email)
		.first();
	return !!user;
}

/**
 * Get user by email
 */
export async function getUserByEmail(
	env: AppBindings,
	email: string
): Promise<any> {
	return await env.AUTH_DB.prepare('SELECT * FROM users WHERE email = ?')
		.bind(email)
		.first();
}
