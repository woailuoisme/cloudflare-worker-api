/**
 * Test Data Factory
 *
 * Provides factory functions to generate test data with realistic defaults.
 * Helps reduce test duplication and improve maintainability.
 */

import { randomUUID } from 'node:crypto';
import { hash } from 'bcryptjs';

export interface UserData {
	id?: string;
	email: string;
	password: string;
	email_verified?: boolean;
	name?: string;
	avatar_url?: string;
	created_at?: Date;
	updated_at?: Date;
}

export interface ArticleData {
	id?: string;
	user_id: string;
	title: string;
	content: string;
	slug?: string;
	excerpt?: string;
	status?: 'draft' | 'published' | 'archived';
	published_at?: Date | null;
	created_at?: Date;
	updated_at?: Date;
}

export interface OTPData {
	id?: string;
	email: string;
	code: string;
	purpose: 'email_verify' | 'password_reset';
	expires_at: Date;
	used_at?: Date | null;
	created_at?: Date;
}

export interface RefreshTokenData {
	id?: string;
	user_id: string;
	token_hash: string;
	expires_at: Date;
	revoked_at?: Date | null;
	created_at?: Date;
}

/**
 * Factory for creating user data
 */
export const userFactory = {
	/**
	 * Create user data with defaults
	 */
	create(data: Partial<UserData> = {}): UserData {
		return {
			id: data.id ?? randomUUID(),
			email: data.email ?? `test-${randomUUID().slice(0, 8)}@example.com`,
			password: data.password ?? 'TestPass123!',
			email_verified: data.email_verified ?? false,
			name: data.name ?? 'Test User',
			avatar_url: data.avatar_url ?? null,
			created_at: data.created_at ?? new Date(),
			updated_at: data.updated_at ?? new Date(),
		};
	},

	/**
	 * Create a verified user
	 */
	verified(data: Partial<UserData> = {}) {
		return this.create({ ...data, email_verified: true });
	},

	/**
	 * Create multiple users
	 */
	createMany(count: number, overrides?: Partial<UserData>) {
		return Array.from({ length: count }, () => this.create(overrides));
	},
};

/**
 * Factory for creating article data
 */
export const articleFactory = {
	/**
	 * Create article data with defaults
	 */
	create(data: Partial<ArticleData> = {}): ArticleData {
		const title = data.title ?? 'Test Article';
		const content = data.content ?? 'This is test article content.';
		const slug = data.slug ?? this.generateSlug(title);

		return {
			id: data.id ?? randomUUID(),
			user_id: data.user_id ?? randomUUID(),
			title,
			content,
			slug,
			excerpt: data.excerpt ?? content.slice(0, 160),
			status: data.status ?? 'draft',
			published_at: data.published_at ?? (data.status === 'published' ? new Date() : null),
			created_at: data.created_at ?? new Date(),
			updated_at: data.updated_at ?? new Date(),
		};
	},

	/**
	 * Generate URL-friendly slug from title
	 */
	generateSlug(title: string): string {
		return title
			.toLowerCase()
			.replace(/[^a-z0-9]+/g, '-')
			.replace(/(^-|-$)/g, '') + '-' + randomUUID().slice(0, 8);
	},

	/**
	 * Create a published article
	 */
	published(data: Partial<ArticleData> = {}) {
		return this.create({ ...data, status: 'published', published_at: new Date() });
	},

	/**
	 * Create multiple articles
	 */
	createMany(count: number, overrides?: Partial<ArticleData>) {
		return Array.from({ length: count }, () => this.create(overrides));
	},
};

/**
 * Factory for creating OTP data
 */
export const otpFactory = {
	/**
	 * Create OTP data with defaults
	 */
	create(data: Partial<OTPData> = {}): OTPData {
		const now = new Date();
		const expiresAt = data.expires_at ?? new Date(now.getTime() + 10 * 60 * 1000); // 10 minutes

		return {
			id: data.id ?? randomUUID(),
			email: data.email,
			code: data.code ?? this.generateOTP(),
			purpose: data.purpose ?? 'email_verify',
			expires_at: expiresAt,
			used_at: data.used_at ?? null,
			created_at: data.created_at ?? now,
		};
	},

	/**
	 * Generate 6-digit OTP
	 */
	generateOTP(): string {
		return Math.floor(100000 + Math.random() * 900000).toString();
	},

	/**
	 * Create an expired OTP
	 */
	expired(data: Partial<OTPData> = {}) {
		return this.create({
			...data,
			expires_at: new Date(Date.now() - 60 * 1000), // 1 minute ago
		});
	},

	/**
	 * Create a used OTP
	 */
	used(data: Partial<OTPData> = {}) {
		return this.create({
			...data,
			used_at: new Date(),
		});
	},
};

/**
 * Factory for creating refresh token data
 */
export const refreshTokenFactory = {
	/**
	 * Create refresh token data with defaults
	 */
	create(data: Partial<RefreshTokenData> = {}): RefreshTokenData {
		const now = new Date();
		const expiresAt = data.expires_at ?? new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000); // 7 days

		return {
			id: data.id ?? randomUUID(),
			user_id: data.user_id,
			token_hash: data.token_hash ?? randomUUID(), // In real app, this would be hashed
			expires_at: expiresAt,
			revoked_at: data.revoked_at ?? null,
			created_at: data.created_at ?? now,
		};
	},

	/**
	 * Create a revoked refresh token
	 */
	revoked(data: Partial<RefreshTokenData> = {}) {
		return this.create({
			...data,
			revoked_at: new Date(),
		});
	},

	/**
	 * Create an expired refresh token
	 */
	expired(data: Partial<RefreshTokenData> = {}) {
		return this.create({
			...data,
			expires_at: new Date(Date.now() - 60 * 1000), // 1 minute ago
		});
	},
};

/**
 * Hash a password for storage
 */
export async function hashPassword(password: string): Promise<string> {
	const { hash } = await import('../src/lib/bcrypt.js');
	return hash(password);
}

/**
 * Generate a JWT token (for testing)
 */
export async function generateToken(
	payload: { sub: string; email?: string },
	secret: string = 'test-secret-key-32-bytes-long-1234567890'
): Promise<string> {
	const { SignJWT } = await import('jose');
	return new SignJWT(payload)
		.setProtectedHeader({ alg: 'HS256' })
		.setIssuedAt()
		.setExpirationTime('15m')
		.sign(new TextEncoder().encode(secret));
}

/**
 * Generate a refresh token (for testing)
 */
export async function generateRefreshToken(
	userId: string,
	secret: string = 'test-secret-key-32-bytes-long-1234567890'
): Promise<string> {
	const { SignJWT } = await import('jose');
	return new SignJWT({ sub: userId, type: 'refresh' })
		.setProtectedHeader({ alg: 'HS256' })
		.setIssuedAt()
		.setExpirationTime('7d')
		.sign(new TextEncoder().encode(secret));
}
