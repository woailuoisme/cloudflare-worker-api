/**
 * API Contracts (copy from specs/001-auth-articles-api/contracts/api.contract.ts)
 *
 * This file should be kept in sync with the spec.
 * For now, we include the necessary types for implementation.
 */

import { z } from 'zod';

// Unified Response Types
export interface ApiSuccess<T = unknown> {
	success: true;
	code: number;
	message: string;
	data: T;
}

export interface ApiError {
	success: false;
	code: number;
	message: string;
	errors?: Record<string, string[]>;
}

export interface PaginationMeta {
	current_page: number;
	per_page: number;
	last_page: number;
	has_more: boolean;
	total: number;
	from: number;
	to: number;
}

export interface PaginatedResponse<T> {
	success: true;
	code: 200;
	message: string;
	data: { items: T[]; meta: PaginationMeta };
}

// Schemas
export const SignupSchema = z.object({
	email: z.string().email({ message: '邮箱格式不正确' }).max(254),
	password: z
		.string()
		.min(8, { message: '密码至少8位' })
		.regex(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^\w\s]).+$/, {
			message: '密码必须包含小写、大写、数字和特殊字符',
		}),
	name: z.string().max(100).optional().nullable(),
});

export const SigninSchema = z.object({
	email: z.string().email(),
	password: z.string().min(1),
});

export const VerifyOTPSchema = z.object({
	email: z.string().email(),
	otp: z.string().regex(/^\d{6}$/, { message: 'OTP 必须是6位数字' }),
});

export const RefreshTokenSchema = z.object({
	refresh_token: z.string().min(1),
});

export const ForgotPasswordSchema = z.object({
	email: z.string().email(),
});

export const ResetPasswordSchema = z.object({
	email: z.string().email(),
	otp: z.string().regex(/^\d{6}$/),
	new_password: z
		.string()
		.min(8)
		.regex(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^\w\s]).+$/),
});

export const UpdateProfileSchema = z.object({
	name: z.string().max(100).optional().nullable(),
	avatar_url: z.string().url().optional().nullable(),
});

export const LogoutSchema = z.object({
	refresh_token: z.string().min(1),
});

// Article Schemas
export const CreateArticleSchema = z.object({
	title: z.string().max(200),
	content: z.string().min(1).max(100000),
	status: z.enum(['draft', 'published']).optional().default('draft'),
});

export const UpdateArticleSchema = z.object({
	title: z.string().max(200).optional(),
	content: z.string().min(1).max(100000).optional(),
	status: z.enum(['draft', 'published', 'archived']).optional(),
});

// Env extension
export interface AppBindings {
	RATE_LIMIT_KV: KVNamespace;
	AUTH_DB: D1Database;
	IMAGE_BUCKET: R2Bucket;
	JWT_SECRET: string;
	ALLOWED_ORIGINS: string;
	RESEND_API_KEY?: string;
	RESEND_FROM_EMAIL?: string;
}

export interface AppEnv {
	Bindings: AppBindings;
}

// Error codes
