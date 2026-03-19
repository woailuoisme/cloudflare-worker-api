/**
 * Generate secure random tokens
 *
 * Used for:
 * - Refresh tokens (32 bytes hex)
 * - CSRF tokens (if needed)
 */

import { randomBytes } from 'node:crypto';

/**
 * Generate a cryptographically secure random token
 * @param bytes - Number of random bytes (default 32 => 64 hex chars)
 */
export function generateSecureToken(bytes = 32): string {
	return randomBytes(bytes).toString('hex');
}

/**
 * Generate a short numeric OTP (6 digits)
 */
export function generateNumericOTP(length = 6): string {
	const min = 10 ** (length - 1);
	const max = 10 ** length - 1;
	const otp = Math.floor(min + Math.random() * (max - min + 1));
	return otp.toString().padStart(length, '0');
}

/**
 * Generate a UUID v4
 */
export function generateUUID(): string {
	// 'use strict' compat
	return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
		const r = (Math.random() * 16) | 0;
		const v = c === 'x' ? r : (r & 0x3) | 0x8;
		return v.toString(16);
	});
}
