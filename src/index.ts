/**
 * Main Application Entry Point
 *
 * Cloudflare Workers + Hono + OpenAPI 3.1
 */

import { fromHono } from 'chanfana';
import type { Context } from 'hono';
import { Hono } from 'hono';
import type { z } from 'zod';
// Schemas
import {
	type AppBindings,
	type AppEnv,
	CreateArticleSchema,
	ForgotPasswordSchema,
	LogoutSchema,
	RefreshTokenSchema,
	ResetPasswordSchema,
	SigninSchema,
	SignupSchema,
	UpdateArticleSchema,
	UpdateProfileSchema,
	VerifyOTPSchema,
} from './contracts/api.contract';
import { articleCreateHandler } from './endpoints/articles/create';
import { articleDeleteHandler } from './endpoints/articles/delete';
import { articleFetchHandler } from './endpoints/articles/fetch';
// Articles
import { articlesListHandler } from './endpoints/articles/list';
import { articleUpdateHandler } from './endpoints/articles/update';
import { forgotPasswordHandler } from './endpoints/auth/forgot-password';
import { logoutHandler } from './endpoints/auth/logout';
import { refreshHandler } from './endpoints/auth/refresh';
import { resetPasswordHandler } from './endpoints/auth/reset-password';
import { signinHandler } from './endpoints/auth/signin';
// Auth
import { signupHandler } from './endpoints/auth/signup';
import { verifyOTPHandler } from './endpoints/auth/verify-otp';
// Handlers
import { healthHandler } from './endpoints/health';
// Helpers & Services
import { success } from './lib/response';
import { auth } from './middleware/auth';
// Middleware
import { corsFromEnv } from './middleware/cors';
import { errorHandler } from './middleware/error-handler';
import { logging } from './middleware/logging';
import {
	rateLimitOTP,
	rateLimitSignin,
	rateLimitSignup,
} from './middleware/rate-limit';
import { securityHeaders } from './middleware/security';
import { validateBody } from './middleware/validation';
import { createAuthService } from './services/auth.service';

const app = new Hono<AppEnv>();

// OpenAPI configuration
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const _openapi = fromHono(app as any, {
	schema: {
		openapi: '3.1.0',
		info: {
			title: 'Worker Auth API',
			version: '1.0.0',
			description:
				'Authentication and Articles REST API built on Cloudflare Workers',
		},
		servers: [
			{ url: 'http://localhost:8787', description: 'Local development' },
		],
	},
	docs_url: '/docs',
	openapi_url: '/openapi.json',
});

// Global middleware
app.use('*', logging);
app.use('*', errorHandler);
app.use('*', securityHeaders);
app.use('*', corsFromEnv(process.env['ALLOWED_ORIGINS']));

// Health
app.get('/health', healthHandler);

// ===========================
// Authentication Routes
// ===========================

app.post(
	'/api/auth/signup',
	rateLimitSignup,
	validateBody(SignupSchema),
	signupHandler
);

app.post(
	'/api/auth/verify-otp',
	rateLimitOTP,
	validateBody(VerifyOTPSchema),
	verifyOTPHandler
);

app.post(
	'/api/auth/signin',
	rateLimitSignin,
	validateBody(SigninSchema),
	signinHandler
);

app.post('/api/auth/refresh', validateBody(RefreshTokenSchema), refreshHandler);

app.post('/api/auth/logout', validateBody(LogoutSchema), logoutHandler);

app.post(
	'/api/auth/forgot-password',
	rateLimitSignup, // same rate limit as signup
	validateBody(ForgotPasswordSchema),
	forgotPasswordHandler
);

app.post(
	'/api/auth/reset-password',
	validateBody(ResetPasswordSchema),
	resetPasswordHandler
);

// ===========================
// Profile Routes
// ===========================

// ===========================
// Profile Routes (Authenticated)
// ===========================

app.get('/api/me', auth, async (c: Context) => {
	const authPayload = (c.req as any).auth;
	const env = c.env as AppBindings;
	const service = createAuthService(env);
	const profile = await service.getUserProfile(authPayload.sub);
	c.res = Response.json(success(profile, 200));
});

app.put(
	'/api/me',
	auth,
	validateBody(UpdateProfileSchema),
	async (c: Context) => {
		const authPayload = (c.req as any).auth;
		const env = c.env as AppBindings;
		const service = createAuthService(env);
		const validated = (c as any).validated as z.infer<
			typeof UpdateProfileSchema
		>;
		const profile = await service.updateProfile(authPayload.sub, validated);
		c.res = Response.json(success(profile, 200, 'Profile updated'));
	}
);

// ===========================
// Articles Routes
// ===========================

app.get('/api/articles', articlesListHandler);

app.get('/api/articles/:id', articleFetchHandler);

app.post(
	'/api/articles',
	auth,
	validateBody(CreateArticleSchema),
	articleCreateHandler
);

app.put(
	'/api/articles/:id',
	auth,
	validateBody(UpdateArticleSchema),
	articleUpdateHandler
);

app.delete('/api/articles/:id', auth, articleDeleteHandler);

// Export app and triggers
export default app;
export * from './triggers/cron';
