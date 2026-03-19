/**
 * JWT Utilities using jose
 *
 * Handles:
 * - Access token: short-lived (15 minutes), HS256
 * - Refresh token: long-lived (7 days), stored separately (this module only generates payload)
 *
 * Refresh tokens are NOT stored here - storage is handled by auth service.
 */

import { jwtVerify, SignJWT } from 'jose';

const JWT_ISSUER = 'worker-api';
const ACCESS_TOKEN_EXPIRES_IN = 15 * 60; // 15 minutes in seconds
const REFRESH_TOKEN_EXPIRES_IN = 7 * 24 * 60 * 60; // 7 days in seconds

/**
 * Get JWT secret from env
 */
function getSecret(secret: string): Uint8Array {
	return new TextEncoder().encode(secret);
}

/**
 * Sign an access token
 */
export async function signAccessToken(
	userId: string,
	email: string,
	secret: string
): Promise<string> {
	const now = Math.floor(Date.now() / 1000);
	const expiresIn = ACCESS_TOKEN_EXPIRES_IN;

	return await new SignJWT({
		sub: userId,
		email,
		iat: now,
		exp: now + expiresIn,
	})
		.setProtectedHeader({ alg: 'HS256' })
		.setIssuedAt(now)
		.setExpirationTime(expiresIn)
		.setIssuer(JWT_ISSUER)
		.sign(getSecret(secret));
}

/**
 * Verify an access token and return the payload
 */
export async function verifyAccessToken(
	token: string,
	secret: string
): Promise<{ sub: string; email: string; iat: number; exp: number }> {
	const { payload } = await jwtVerify(token, getSecret(secret), {
		issuer: JWT_ISSUER,
	});

	return payload as { sub: string; email: string; iat: number; exp: number };
}

/**
 * Sign a refresh token payload (not stored, just sent to client)
 * The plaintext token sent to client is random and stored hashed in DB.
 * This JWT contains the user_id but is longer-lived.
 */
export async function signRefreshToken(
	userId: string,
	secret: string
): Promise<string> {
	const now = Math.floor(Date.now() / 1000);
	const expiresIn = REFRESH_TOKEN_EXPIRES_IN;

	return await new SignJWT({
		sub: userId,
		iat: now,
		exp: now + expiresIn,
	})
		.setProtectedHeader({ alg: 'HS256' })
		.setIssuedAt(now)
		.setExpirationTime(expiresIn)
		.setIssuer(JWT_ISSUER)
		.sign(getSecret(secret));
}

/**
 * Verify a refresh token JWT (does NOT check against DB)
 * This only validates the token signature and expiration.
 * Storage revocation is checked separately in auth service.
 */
export async function verifyRefreshToken(
	token: string,
	secret: string
): Promise<{ sub: string; iat: number; exp: number }> {
	const { payload } = await jwtVerify(token, getSecret(secret), {
		issuer: JWT_ISSUER,
	});

	// Refresh token payload only has sub, iat, exp (no email to reduce info leakage)
	return {
		sub: payload.sub as string,
		iat: payload.iat as number,
		exp: payload.exp as number,
	};
}

/**
 * Get token expiration timestamp from payload
 */
export function getTokenExpiration(payload: { exp: number }): Date {
	return new Date(payload.exp * 1000);
}

/**
 * Check if token is expired (client-side check before sending)
 */
export function isTokenExpired(payload: { exp: number }): boolean {
	const now = Math.floor(Date.now() / 1000);
	return payload.exp < now;
}
