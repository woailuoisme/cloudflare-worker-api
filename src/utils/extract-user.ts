/**
 * Extract user information from JWT payload (after auth middleware)
 *
 * This is primarily used by endpoints to get the current user_id from context.
 * The auth middleware should attach payload to c.req.auth.
 */

export interface JwtPayload {
	sub: string; // user_id
	email: string;
	iat: number;
	exp: number;
}

/**
 * Get the current user_id from the auth payload
 */
export function getUserId(authPayload: JwtPayload): string {
	return authPayload.sub;
}

/**
 * Get the current user email from the auth payload
 */
export function getUserEmail(authPayload: JwtPayload): string {
	return authPayload.email;
}

/**
 * Check if the token is still valid (exp check)
 */
export function isTokenValid(payload: { exp: number }): boolean {
	const now = Math.floor(Date.now() / 1000);
	return payload.exp > now;
}
