/**
 * Authentication Service
 *
 * Core business logic for:
 * - User signup with email verification (OTP)
 * - OTP verification
 * - User signin with JWT issuance
 * - Token refresh (rotation)
 * - Logout (revoke)
 * - Forgot / Reset password
 * - User profile management
 */

import type { AppBindings } from '@/contracts/api.contract';
import { comparePassword, hashPassword } from '@/lib/bcrypt';
import { getDb } from '@/lib/db';
import { sendOTPEmail } from '@/lib/email';
import {
	EmailNotVerifiedError,
	InvalidCredentialsError,
	OTPExpiredError,
	OTPInvalidError,
	RefreshTokenRevokedError,
	ValidationError,
} from '@/lib/errors';
import { signAccessToken } from '@/lib/jwt';
import { error as logError } from '@/lib/logger';
import {
	generateOTP,
	generateSecureToken,
	getOTPExpiration,
} from '@/utils/generate-token';

/**
 * Authentication Service
 */
interface UserRow {
	id: string;
	email: string;
	email_verified: boolean | number;
	password_hash: string;
	name?: string | null;
	avatar_url?: string | null;
	created_at?: string;
	updated_at?: string;
}

interface RefreshTokenRow {
	id: string;
	user_id: string;
	expires_at: string;
	revoked_at?: string | null;
}

interface OtpRow {
	id: string;
	expires_at: string;
	used_at?: string | null;
}

/**
 * Authentication Service
 */
export class AuthService {
	private env: AppBindings;

	constructor(env: AppBindings) {
		this.env = env;
	}

	private get db() {
		return getDb(this.env);
	}

	async signup(
		email: string,
		password: string,
		name?: string | null
	): Promise<{ user: any; tokens: any }> {
		// Check if user exists
		const existing = await this.db
			.prepare('SELECT id FROM users WHERE email = ?')
			.bind(email)
			.first<UserRow>();
		if (existing) {
			throw new ValidationError('Email already registered', {
				email: ['Email already in use'],
			});
		}

		// Hash password
		const passwordHash = await hashPassword(password);

		// Create user (unverified)
		const userId = generateSecureToken(16); // uuid would be better but random 32 hex chars also works
		const now = new Date().toISOString();

		await this.db
			.prepare(
				`INSERT INTO users (id, email, email_verified, password_hash, name, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
			)
			.bind(userId, email, false, passwordHash, name ?? null, now, now)
			.run();

		// Generate OTP for email verification
		const otpCode = generateOTP();
		const expiresAt = getOTPExpiration();
		await this.db
			.prepare(
				`INSERT INTO otp_codes (id, email, code, purpose, expires_at, created_at)
       VALUES (?, ?, ?, ?, ?, ?)`
			)
			.bind(
				generateSecureToken(16),
				email,
				otpCode,
				'email_verify',
				expiresAt.toISOString(),
				now
			)
			.run();

		// Send OTP email (fire and forget, errors don't block signup)
		try {
			await sendOTPEmail(email, otpCode, 'email_verify');
		} catch (emailErr) {
			logError('Failed to send OTP email', {
				error: emailErr instanceof Error ? emailErr.message : String(emailErr),
			});
			// Continue - user can request another OTP
		}

		// Generate tokens
		const accessToken = await signAccessToken(
			userId,
			email,
			this.env.JWT_SECRET
		);
		const refreshTokenPlain = generateSecureToken(32);
		const refreshTokenHash = await hashPassword(refreshTokenPlain);

		// Store refresh token hash
		const refreshExpires = new Date(
			Date.now() + 7 * 24 * 60 * 60 * 1000
		).toISOString();
		await this.db
			.prepare(
				`INSERT INTO refresh_tokens (id, user_id, token_hash, expires_at, created_at)
       VALUES (?, ?, ?, ?, ?)`
			)
			.bind(
				generateSecureToken(16),
				userId,
				refreshTokenHash,
				refreshExpires,
				now
			)
			.run();

		// Return user data (exclude password_hash)
		const user = await this.getUserProfile(userId);

		return {
			user,
			tokens: {
				access_token: accessToken,
				refresh_token: refreshTokenPlain,
				expires_in: 15 * 60,
			},
		};
	}

	/**
	 * Verify OTP code (for email verification or password reset)
	 */
	async verifyOTP(
		email: string,
		code: string,
		purpose: 'email_verify' | 'password_reset'
	): Promise<void> {
		// Find valid, unused OTP
		const now = new Date().toISOString();
		const otp = await this.db
			.prepare(
				`SELECT id, expires_at, used_at FROM otp_codes
       WHERE email = ? AND code = ? AND purpose = ? AND used_at IS NULL
       ORDER BY created_at DESC LIMIT 1`
			)
			.bind(email, code, purpose)
			.first<OtpRow>();

		if (!otp) {
			throw new OTPInvalidError();
		}

		if (new Date(otp.expires_at) < new Date()) {
			throw new OTPExpiredError();
		}

		// Mark as used (idempotent: once used, subsequent calls fail)
		await this.db
			.prepare('UPDATE otp_codes SET used_at = ? WHERE id = ?')
			.bind(now, otp.id)
			.run();

		if (purpose === 'email_verify') {
			await this.db
				.prepare(
					'UPDATE users SET email_verified = true, updated_at = ? WHERE email = ?'
				)
				.bind(now, email)
				.run();
		}
	}

	/**
	 * Sign in with email and password
	 */
	async signin(
		email: string,
		password: string
	): Promise<{ user: any; tokens: any }> {
		// Find user
		const user = await this.db
			.prepare(
				'SELECT id, email, email_verified, password_hash, name, avatar_url, created_at, updated_at FROM users WHERE email = ?'
			)
			.bind(email)
			.first<UserRow>();

		if (!user) {
			throw new InvalidCredentialsError();
		}

		// Verify password
		const valid = await comparePassword(password, user.password_hash);
		if (!valid) {
			throw new InvalidCredentialsError();
		}

		// Check email verification
		if (!user.email_verified) {
			throw new EmailNotVerifiedError();
		}

		// Issue tokens
		const accessToken = await signAccessToken(
			user.id,
			user.email,
			this.env.JWT_SECRET
		);
		const refreshTokenPlain = generateSecureToken(32);
		const refreshTokenHash = await hashPassword(refreshTokenPlain);
		const now = new Date().toISOString();
		const refreshExpires = new Date(
			Date.now() + 7 * 24 * 60 * 60 * 1000
		).toISOString();

		await this.db
			.prepare(
				`INSERT INTO refresh_tokens (id, user_id, token_hash, expires_at, created_at)
       VALUES (?, ?, ?, ?, ?)`
			)
			.bind(
				generateSecureToken(16),
				user.id,
				refreshTokenHash,
				refreshExpires,
				now
			)
			.run();

		// Remove password_hash from user object
		const { password_hash: _, ...userSafe } = user as any;

		return {
			user: userSafe,
			tokens: {
				access_token: accessToken,
				refresh_token: refreshTokenPlain,
				expires_in: 15 * 60,
			},
		};
	}

	/**
	 * Refresh access token using refresh token
	 */
	async refreshAccessToken(
		refreshTokenPlain: string
	): Promise<{ user: any; tokens: any }> {
		// Hash the provided token
		const tokenHash = await hashPassword(refreshTokenPlain);

		// Find matching refresh token
		const now = new Date().toISOString();
		const refreshToken = await this.db
			.prepare(
				'SELECT id, user_id, expires_at, revoked_at FROM refresh_tokens WHERE token_hash = ?'
			)
			.bind(tokenHash)
			.first<RefreshTokenRow>();

		if (!refreshToken) {
			throw new InvalidCredentialsError('Invalid refresh token');
		}

		if (refreshToken.revoked_at) {
			throw new RefreshTokenRevokedError();
		}

		if (new Date(refreshToken.expires_at) < new Date()) {
			throw new RefreshTokenRevokedError('Refresh token expired');
		}

		// Revoke old token
		await this.db
			.prepare('UPDATE refresh_tokens SET revoked_at = ? WHERE id = ?')
			.bind(now, refreshToken.id)
			.run();

		// Get user info
		const user = await this.db
			.prepare(
				'SELECT id, email, email_verified, name, avatar_url, created_at, updated_at FROM users WHERE id = ?'
			)
			.bind(refreshToken.user_id)
			.first<UserRow>();

		if (!user) {
			throw new InvalidCredentialsError('Associated user not found');
		}

		// Issue new token pair
		const accessToken = await signAccessToken(
			user.id,
			user.email,
			this.env.JWT_SECRET
		);
		const newRefreshTokenPlain = generateSecureToken(32);
		const newRefreshTokenHash = await hashPassword(newRefreshTokenPlain);
		const newRefreshExpires = new Date(
			Date.now() + 7 * 24 * 60 * 60 * 1000
		).toISOString();

		await this.db
			.prepare(
				`INSERT INTO refresh_tokens (id, user_id, token_hash, expires_at, created_at)
       VALUES (?, ?, ?, ?, ?)`
			)
			.bind(
				generateSecureToken(16),
				user.id,
				newRefreshTokenHash,
				newRefreshExpires,
				now
			)
			.run();

		const { password_hash: _, ...userSafe } = user as any;

		return {
			user: userSafe,
			tokens: {
				access_token: accessToken,
				refresh_token: newRefreshTokenPlain,
				expires_in: 15 * 60,
			},
		};
	}

	/**
	 * Logout - revoke refresh token
	 */
	async logout(refreshTokenPlain: string): Promise<void> {
		const tokenHash = await hashPassword(refreshTokenPlain);
		const now = new Date().toISOString();

		const result = await this.db
			.prepare(
				'UPDATE refresh_tokens SET revoked_at = ? WHERE token_hash = ? AND revoked_at IS NULL'
			)
			.bind(now, tokenHash)
			.run();

		if (result.meta.changes === 0) {
			throw new InvalidCredentialsError(
				'Refresh token not found or already revoked'
			);
		}
	}

	/**
	 * Forgot password - send OTP
	 */
	async forgotPassword(email: string): Promise<void> {
		// Rate limiting is handled by middleware, so we assume passed

		// Check if user exists; if not, still succeed (security: don't leak existence)
		const user = await this.db
			.prepare('SELECT id FROM users WHERE email = ?')
			.bind(email)
			.first<UserRow>();

		if (!user) {
			return; // Silently succeed
		}

		// Create OTP for password reset
		const otpCode = generateOTP();
		const expiresAt = getOTPExpiration();
		const now = new Date().toISOString();

		await this.db
			.prepare(
				`INSERT INTO otp_codes (id, email, code, purpose, expires_at, created_at)
       VALUES (?, ?, ?, ?, ?, ?)`
			)
			.bind(
				generateSecureToken(16),
				email,
				otpCode,
				'password_reset',
				expiresAt.toISOString(),
				now
			)
			.run();

		// Send email (fire and forget)
		try {
			await sendOTPEmail(email, otpCode, 'password_reset');
		} catch (err) {
			logError('Failed to send password reset OTP', {
				error: err instanceof Error ? err.message : String(err),
			});
		}
	}

	/**
	 * Reset password using OTP
	 */
	async resetPassword(
		email: string,
		otpCode: string,
		newPassword: string
	): Promise<void> {
		// Verify OTP (purpose = password_reset)
		const now = new Date().toISOString();

		const otp = await this.db
			.prepare(
				`SELECT id, expires_at, used_at FROM otp_codes
       WHERE email = ? AND code = ? AND purpose = 'password_reset' AND used_at IS NULL
       ORDER BY created_at DESC LIMIT 1`
			)
			.bind(email, otpCode)
			.first<OtpRow>();

		if (!otp) {
			throw new OTPInvalidError();
		}

		if (new Date(otp.expires_at) < new Date()) {
			throw new OTPExpiredError();
		}

		// Mark OTP used
		await this.db
			.prepare('UPDATE otp_codes SET used_at = ? WHERE id = ?')
			.bind(now, otp.id)
			.run();

		// Update user password
		const newPasswordHash = await hashPassword(newPassword);
		await this.db
			.prepare(
				'UPDATE users SET password_hash = ?, updated_at = ? WHERE email = ?'
			)
			.bind(newPasswordHash, now, email)
			.run();

		// Optionally revoke all existing refresh tokens for security
		// await this.db.exec(`UPDATE refresh_tokens SET revoked_at = ? WHERE user_id = (SELECT id FROM users WHERE email = ?)`, now, email);
	}

	/**
	 * Get user profile by ID
	 */
	async getUserProfile(userId: string): Promise<any> {
		const user = await this.db
			.prepare(
				'SELECT id, email, email_verified, name, avatar_url, created_at, updated_at FROM users WHERE id = ?'
			)
			.bind(userId)
			.first<UserRow>();

		return user;
	}

	/**
	 * Update user profile (name, avatar)
	 */
	async updateProfile(
		userId: string,
		updates: { name?: string | null; avatar_url?: string | null }
	): Promise<any> {
		const now = new Date().toISOString();
		const fields: string[] = [];
		const params: any[] = [];

		if (updates.name !== undefined) {
			fields.push('name = ?');
			params.push(updates.name);
		}
		if (updates.avatar_url !== undefined) {
			fields.push('avatar_url = ?');
			params.push(updates.avatar_url);
		}

		if (fields.length === 0) {
			return this.getUserProfile(userId);
		}

		fields.push('updated_at = ?');
		params.push(now);
		params.push(userId);

		await this.db
			.prepare(`UPDATE users SET ${fields.join(', ')} WHERE id = ?`)
			.bind(...params)
			.run();

		return this.getUserProfile(userId);
	}
}

// Factory function
export function createAuthService(env: AppBindings): AuthService {
	return new AuthService(env);
}
