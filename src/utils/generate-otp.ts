/**
 * OTP Generation Utilities
 *
 * Used for email verification and password reset.
 */

/**
 * Generate a 6-digit numeric OTP as string
 */
export function generateOTP(): string {
	const min = 100000; // 6 digits
	const max = 999999;
	const otp = Math.floor(min + Math.random() * (max - min + 1));
	return otp.toString();
}

/**
 * Get OTP expiration datetime (10 minutes from now)
 */
export function getOTPExpiration(): Date {
	const expiresAt = new Date();
	expiresAt.setMinutes(expiresAt.getMinutes() + 10);
	return expiresAt;
}

/**
 * Check if OTP is expired (comparing to current time)
 */
export function isOTPExpired(expiresAt: Date | string): boolean {
	const expiry = new Date(expiresAt);
	return Date.now() > expiry.getTime();
}
