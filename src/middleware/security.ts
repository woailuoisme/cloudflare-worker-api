/**
 * Security Headers Middleware
 *
 * Sets various security-related HTTP headers to protect against common attacks.
 */

import type { Context, Next } from 'hono';

export async function securityHeaders(c: Context, next: Next): Promise<void> {
	// Set security headers before response is sent
	const headers = c.res.headers;

	// Prevent MIME type sniffing
	headers.set('X-Content-Type-Options', 'nosniff');

	// Prevent clickjacking
	headers.set('X-Frame-Options', 'DENY');

	// Enable XSS protection in browsers (legacy but harmless)
	headers.set('X-XSS-Protection', '1; mode=block');

	// Referrer policy
	headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');

	// Permissions policy (restrict dangerous features)
	headers.set('Permissions-Policy', 'geolocation=(), microphone=(), camera=()');

	// Content Security Policy - for JSON API, very restrictive
	// Allow self for scripts, styles (if any admin UI served from same origin)
	headers.set(
		'Content-Security-Policy',
		"default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https:;"
	);

	await next();
}
