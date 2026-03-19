/**
 * Rate Limiting Middleware using Cloudflare KV
 *
 * Implements fixed-window algorithm.
 * Keys:
 * - Global IP: `rl:ip:{ip}`
 * - Email-based: `rl:email:{emailHash}`
 *
 * Policies defined in data-model.md:
 * - Global: 100 req/min
 * - Signin failures: 5 per 15min per IP
 * - Signup: 5 per hour per email
 */

import { sha256 } from '@oslojs/crypto/sha2';
import { encodeHexLowerCase } from '@oslojs/encoding';
import type { Context, Next } from 'hono';
import { warn as logWarn } from '@/lib/logger';

// Rate limit policies
interface RateLimitPolicy {
	keyPrefix: string; // e.g., 'rl:ip'
	ttl: number; // seconds (window)
	limit: number; // max requests per window
}

const POLICIES: Record<string, RateLimitPolicy> = {
	global: { keyPrefix: 'rl:ip', ttl: 60, limit: 100 },
	signin: { keyPrefix: 'rl:ip:signin', ttl: 900, limit: 5 },
	signup: { keyPrefix: 'rl:email', ttl: 3600, limit: 5 },
	otp: { keyPrefix: 'rl:otp', ttl: 3600, limit: 5 },
	password_reset: { keyPrefix: 'rl:pwd', ttl: 900, limit: 3 },
};

async function hashEmail(email: string): Promise<string> {
	const encoder = new TextEncoder();
	const data = encoder.encode(email.toLowerCase().trim());
	const hash = sha256(data);
	return encodeHexLowerCase(hash).slice(0, 16); // truncate for shorter key
}

/**
 * Rate limit middleware for a specific policy
 */
async function rateLimit(
	policyName: keyof typeof POLICIES,
	c: Context,
	next: Next
): Promise<void> {
	const policy = POLICIES[policyName];
	if (!policy) {
		throw new Error(`Unknown rate limit policy: ${policyName}`);
	}

	const kv = (c as any).env?.RATE_LIMIT_KV;
	if (!kv) {
		logWarn('Rate limit KV namespace not bound, skipping');
		await next();
		return;
	}

	let key: string;
	switch (policyName) {
		case 'global': {
			const ip =
				c.req.header('CF-Connecting-IP') ||
				c.req.header('X-Forwarded-For') ||
				'unknown';
			key = `${policy.keyPrefix}:${ip}`;
			break;
		}
		case 'signup':
		case 'otp': {
			let email: string | undefined;
			try {
				const body = await c.req.json();
				email = body.email;
			} catch {
				// If no body, try to extract from route or skip
			}
			if (!email) {
				await next();
				return;
			}
			key = `${policy.keyPrefix}:${await hashEmail(email)}`;
			break;
		}
		case 'password_reset':
			// Similar to signup
			try {
				const body = await c.req.json();
				const email = body.email;
				if (email) {
					key = `${policy.keyPrefix}:${await hashEmail(email)}`;
				} else {
					await next();
					return;
				}
			} catch {
				await next();
				return;
			}
			break;
		default: {
			// For IP-based policies (signin, global)
			const ip =
				c.req.header('CF-Connecting-IP') ||
				c.req.header('X-Forwarded-For') ||
				'unknown';
			key = `${policy.keyPrefix}:${ip}`;
		}
	}

	// Current window start (fixed window)
	const now = Math.floor(Date.now() / 1000);
	const windowStart = Math.floor(now / policy.ttl) * policy.ttl;
	const windowKey = `${key}:${windowStart}`;

	// Read current count
	const raw = await kv.get(windowKey, 'text');
	const count = raw ? Number.parseInt(raw, 10) : 0;

	if (count >= policy.limit) {
		const retryAfter = windowStart + policy.ttl - now;
		c.res.headers.set('X-RateLimit-Limit', policy.limit.toString());
		c.res.headers.set('X-RateLimit-Remaining', '0');
		c.res.headers.set(
			'X-RateLimit-Reset',
			(windowStart + policy.ttl).toString()
		);
		c.status(429);
		c.res.headers.set('Content-Type', 'application/json');
		await c.json({
			success: false,
			code: 'RATE_LIMIT_EXCEEDED',
			message: 'Too many requests',
			details: { retry_after: retryAfter },
		});
		return;
	}

	// Increment and save with TTL
	const newCount = count + 1;
	const ttl = policy.ttl - (now - windowStart);
	await kv.put(windowKey, newCount.toString(), { expirationTtl: ttl });

	// Set rate limit headers
	c.res.headers.set('X-RateLimit-Limit', policy.limit.toString());
	c.res.headers.set(
		'X-RateLimit-Remaining',
		(policy.limit - newCount).toString()
	);
	c.res.headers.set('X-RateLimit-Reset', (windowStart + policy.ttl).toString());

	await next();
}

/**
 * Global rate limit (100 req/min per IP)
 */
export async function rateLimitGlobal(c: Context, next: Next): Promise<void> {
	await rateLimit('global', c, next);
}

/**
 * Signin rate limit (5 failures per 15min per IP)
 */
export async function rateLimitSignin(c: Context, next: Next): Promise<void> {
	await rateLimit('signin', c, next);
}

/**
 * Signup rate limit (5 attempts per hour per email)
 */
export async function rateLimitSignup(c: Context, next: Next): Promise<void> {
	await rateLimit('signup', c, next);
}

/**
 * OTP rate limit (5 codes per hour per email)
 */
export async function rateLimitOTP(c: Context, next: Next): Promise<void> {
	await rateLimit('otp', c, next);
}
