/**
 * CORS Middleware
 *
 * Configures Access-Control-Allow-* headers based on ALLOWED_ORIGINS.
 * Supports preflight OPTIONS requests.
 */

import type { Context, Next } from 'hono';

interface CorsOptions {
	allowedOrigins: string[];
	allowCredentials?: boolean;
	allowHeaders?: string[];
	allowMethods?: string[];
	exposeHeaders?: string[];
	maxAge?: number;
}

/**
 * Parse comma-separated origins string
 */
function parseOrigins(origins: string): string[] {
	return origins
		.split(',')
		.map((o) => o.trim())
		.filter(Boolean);
}

/**
 * Check if origin is allowed
 */
function isOriginAllowed(origin: string, allowed: string[]): boolean {
	if (allowed.includes('*')) {
		return true;
	}
	return allowed.includes(origin);
}

/**
 * Create CORS middleware
 */
export function cors(options: CorsOptions | string) {
	const opts: CorsOptions =
		typeof options === 'string'
			? { allowedOrigins: parseOrigins(options) }
			: options;

	const allowedOrigins = opts.allowedOrigins;
	const allowCredentials = opts.allowCredentials ?? true;
	const allowHeaders = opts.allowHeaders ?? [
		'Content-Type',
		'Authorization',
		'X-Request-ID',
	];
	const allowMethods = opts.allowMethods ?? [
		'GET',
		'POST',
		'PUT',
		'DELETE',
		'PATCH',
		'OPTIONS',
	];
	const exposeHeaders = opts.exposeHeaders ?? [];
	const maxAge = opts.maxAge ?? 86400; // 24 hours

	return async (c: Context, next: Next): Promise<void> => {
		const origin = c.req.header('Origin');
		const requestMethod = c.req.method;

		// Handle preflight OPTIONS request
		if (requestMethod === 'OPTIONS') {
			if (origin && isOriginAllowed(origin, allowedOrigins)) {
				c.res.headers.set('Access-Control-Allow-Origin', origin);
				c.res.headers.set(
					'Access-Control-Allow-Methods',
					allowMethods.join(', ')
				);
				c.res.headers.set(
					'Access-Control-Allow-Headers',
					allowHeaders.join(', ')
				);
				c.res.headers.set('Access-Control-Max-Age', maxAge.toString());
				if (allowCredentials) {
					c.res.headers.set('Access-Control-Allow-Credentials', 'true');
				}
				if (exposeHeaders.length > 0) {
					c.res.headers.set(
						'Access-Control-Expose-Headers',
						exposeHeaders.join(', ')
					);
				}
				c.res.status = 204;
				return;
			}
			// Not allowed preflight - continue to next (could return 403)
			await next();
			return;
		}

		// Regular request - set CORS headers if origin allowed
		if (origin && isOriginAllowed(origin, allowedOrigins)) {
			c.res.headers.set('Access-Control-Allow-Origin', origin);
			if (allowCredentials) {
				c.res.headers.set('Access-Control-Allow-Credentials', 'true');
			}
			if (exposeHeaders.length > 0) {
				c.res.headers.set(
					'Access-Control-Expose-Headers',
					exposeHeaders.join(', ')
				);
			}
		}

		await next();
	};
}

/**
 * Factory: create CORS middleware from env var (comma-separated origins)
 */
export function corsFromEnv(
	originsEnv: string | undefined,
	overrides: Partial<CorsOptions> = {}
): ReturnType<typeof cors> {
	const origins = originsEnv ? parseOrigins(originsEnv) : [];
	return cors({ ...overrides, allowedOrigins: origins });
}
