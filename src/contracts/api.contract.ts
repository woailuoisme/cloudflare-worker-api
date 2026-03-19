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

export type EmptySuccess = { success: true; code: number; message: string };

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

// Response Data Types
export interface UserData {
	id: string;
	email: string;
	email_verified: boolean;
	name?: string | null;
	avatar_url?: string | null;
	created_at: string;
	updated_at?: string;
}

export interface TokenPair {
	access_token: string;
	refresh_token: string;
	expires_in: number;
}

export type AuthSuccessData = { user: UserData; tokens: TokenPair };
export type MeSuccessData = UserData;

export interface ArticleData {
	id: string;
	user_id: string;
	title: string;
	slug: string;
	content: string;
	excerpt?: string | null;
	status: 'draft' | 'published' | 'archived';
	published_at?: string | null;
	created_at: string;
	updated_at: string;
	author_name: string;
	author_avatar?: string | null;
}

export interface ArticleListItemData {
	id: string;
	title: string;
	slug: string;
	excerpt?: string | null;
	published_at?: string | null;
	created_at: string;
	author_name: string;
	author_avatar?: string | null;
}

export interface HealthData {
	status: 'ok' | 'error';
	timestamp: string;
	uptime?: number;
	version?: string;
}

// Env extension
export interface AppEnv {
	RATE_LIMIT_KV: KVNamespace;
	AUTH_DB: D1Database;
	JWT_SECRET: string;
	ALLOWED_ORIGINS: string;
	RESEND_API_KEY?: string;
}

// Error codes
export const ErrorCodes = {
	INVALID_CREDENTIALS: 'INVALID_CREDENTIALS',
	EMAIL_NOT_VERIFIED: 'EMAIL_NOT_VERIFIED',
	INVALID_TOKEN: 'INVALID_TOKEN',
	TOKEN_EXPIRED: 'TOKEN_EXPIRED',
	REFRESH_TOKEN_REVOKED: 'REFRESH_TOKEN_REVOKED',
	OTP_INVALID: 'OTP_INVALID',
	OTP_EXPIRED: 'OTP_EXPIRED',
	OTP_ALREADY_USED: 'OTP_ALREADY_USED',
	RATE_LIMIT_EXCEEDED: 'RATE_LIMIT_EXCEEDED',
	ARTICLE_NOT_FOUND: 'ARTICLE_NOT_FOUND',
	ARTICLE_NOT_AUTHOR: 'ARTICLE_NOT_AUTHOR',
	ARTICLE_ALREADY_PUBLISHED: 'ARTICLE_ALREADY_PUBLISHED',
	VALIDATION_ERROR: 'VALIDATION_ERROR',
	INTERNAL_ERROR: 'INTERNAL_ERROR',
	SERVICE_UNAVAILABLE: 'SERVICE_UNAVAILABLE',
} as const;
