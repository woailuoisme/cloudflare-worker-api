/**
 * Password Hashing Utilities using bcryptjs
 *
 * Since bcryptjs is pure JS and works in Workers without native modules.
 */

import { compare, hash } from 'bcryptjs';

/**
 * Bcrypt cost factor - balance between security and performance
 * Workers have limited CPU time, so 11 is a good compromise.
 * Production might consider 12 if performance allows.
 */
export const BCRYPT_COST = 11;

/**
 * Hash a plaintext password
 */
export async function hashPassword(
	plain: string,
	cost: number = BCRYPT_COST
): Promise<string> {
	return await hash(plain, cost);
}

/**
 * Compare a plaintext password against a bcrypt hash
 */
export async function comparePassword(
	plain: string,
	hashStr: string
): Promise<boolean> {
	return await compare(plain, hashStr);
}

/**
 * Verify that a hash was created with expected cost
 * (Optional, for security audits)
 */
export function getHashCost(hashStr: string): number {
	// bcrypt hash format: $2a$CC$...
	const parts = hashStr.split('$');
	if (parts.length >= 3) {
		const costPart = parts[2];
		if (costPart) {
			return Number.parseInt(costPart, 10);
		}
	}
	return 0;
}

/**
 * Check if a password meets minimum complexity requirements
 */
export function isPasswordStrong(password: string): {
	valid: boolean;
	errors: string[];
} {
	const errors: string[] = [];

	if (password.length < 8) {
		errors.push('Password must be at least 8 characters');
	}

	if (!/[a-z]/.test(password)) {
		errors.push('Password must contain at least one lowercase letter');
	}

	if (!/[A-Z]/.test(password)) {
		errors.push('Password must contain at least one uppercase letter');
	}

	if (!/\d/.test(password)) {
		errors.push('Password must contain at least one digit');
	}

	if (!/[^\w\s]/.test(password)) {
		errors.push('Password must contain at least one special character');
	}

	return {
		valid: errors.length === 0,
		errors,
	};
}
