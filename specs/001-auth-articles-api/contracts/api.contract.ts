/**
 * API Contracts: Authentication & Articles API (Unified Response Format)
 *
 * 统一响应格式:
 * - Success: { success: true, code: number, message: string, data: T }
 * - Error:   { success: false, code: number, message: string, errors?: Record<string, string[]> }
 *
 * This file defines TypeScript interfaces and Zod schemas for all API endpoints.
 * Used for:
 * - Type-safe request/response handling in Hono
 * - OpenAPI 3.1 schema generation via chanfana
 * - Client SDK generation (future)
 */

import { z } from 'zod';

// ============================================================================
// Unified Response Types
// ============================================================================

/**
 * 统一成功响应格式
 */
export interface ApiSuccess<T = unknown> {
  success: true;
  code: number; // HTTP status code
  message: string; // 人类可读的消息 (i18n key or literal)
  data: T;
}

/**
 * 统一错误响应格式
 */
export interface ApiError {
  success: false;
  code: number; // HTTP status code (e.g., 400, 401, 422, 500)
  message: string; // 概括性错误消息
  errors?: Record<string, string[]>; // 字段级验证错误 { field: ['error msg'] }
}

/**
 * 分页元数据
 */
export interface PaginationMeta {
  current_page: number;
  per_page: number;
  last_page: number;
  has_more: boolean;
  total: number;
  from: number;
  to: number;
}

/**
 * 统一分页响应格式
 */
export interface PaginatedResponse<T> {
  success: true;
  code: 200;
  message: string;
  data: {
    items: T[];
    meta: PaginationMeta;
  };
}

/** 空成功响应 (如 204 No Content) */
export type EmptySuccess = { success: true; code: number; message: string };

// ============================================================================
// Common Types
// ============================================================================

export type JSON = string | number | boolean | null | JSON[] | { [key: string]: JSON };

// ============================================================================
// Authentication Schemas
// ============================================================================

/** Signup Request */
export const SignupSchema = z.object({
  email: z.string().email({ message: '邮箱格式不正确' }).max(254),
  password: z.string()
    .min(8, { message: '密码至少8位' })
    .regex(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^\w\s]).+$/, {
      message: '密码必须包含小写、大写、数字和特殊字符'
    }),
  name: z.string().max(100).optional().nullable(),
});

/** Signin Request */
export const SigninSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

/** OTP Verification */
export const VerifyOTPSchema = z.object({
  email: z.string().email(),
  otp: z.string().regex(/^\d{6}$/, { message: 'OTP 必须是6位数字' }),
});

/** Refresh Token Request */
export const RefreshTokenSchema = z.object({
  refresh_token: z.string().min(1),
});

/** Forgot Password Request */
export const ForgotPasswordSchema = z.object({
  email: z.string().email(),
});

/** Reset Password Request */
export const ResetPasswordSchema = z.object({
  email: z.string().email(),
  otp: z.string().regex(/^\d{6}$/),
  new_password: z.string()
    .min(8)
    .regex(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^\w\s]).+$/),
});

/** Update Profile Request */
export const UpdateProfileSchema = z.object({
  name: z.string().max(100).optional().nullable(),
  avatar_url: z.string().url().optional().nullable(),
});

/** Logout Request */
export const LogoutSchema = z.object({
  refresh_token: z.string().min(1),
});

// ============================================================================
// Authentication Response Data Types (inside ApiSuccess.data)
// ============================================================================

/** User data (excludes password_hash) */
export interface UserData {
  id: string;
  email: string;
  email_verified: boolean;
  name?: string | null;
  avatar_url?: string | null;
  created_at: string; // ISO 8601
  updated_at?: string; // ISO 8601 (optional for some responses)
}

/** Token pair */
export interface TokenPair {
  access_token: string;
  refresh_token: string;
  expires_in: number; // seconds (typically 900 = 15min)
}

/** Auth success response: data contains user + tokens */
export type AuthSuccessData = {
  user: UserData;
  tokens: TokenPair;
};

/** Me response: data contains user only */
export type MeSuccessData = UserData;

// ============================================================================
// Article Schemas & Response Types
// ============================================================================

/** Article data (full) */
export interface ArticleData {
  id: string;
  user_id: string;
  title: string;
  slug: string;
  content: string;
  excerpt?: string | null;
  status: 'draft' | 'published' | 'archived';
  published_at?: string | null; // ISO 8601
  created_at: string;
  updated_at: string;
  author_name: string;
  author_avatar?: string | null;
}

/** Article list item (public, excerpt only) */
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

/** Create/Update payloads */
export type CreateArticleData = ArticleData; // response after creation
export type UpdateArticleData = ArticleData; // response after update

// ============================================================================
// System Schemas
// ============================================================================

/** Health Check Data */
export interface HealthData {
  status: 'ok' | 'error';
  timestamp: string; // ISO 8601
  uptime?: number; // seconds
  version?: string;
}

// ============================================================================
// Hono Context Extensions
// ============================================================================

/**
 * Extend Hono's Context 'Bindings' to include our Env interface
 * (Cloudflare Worker environment bindings)
 */
export interface Env {
  // KV Namespaces
  RATE_LIMIT_KV: KVNamespace;
  // D1 Database
  AUTH_DB: D1Database;
  // Wrangler Variables
  JWT_SECRET: string;
  ALLOWED_ORIGINS: string; // comma-separated
  RESEND_API_KEY?: string; // optional (only needed if sending emails)
  // (other bindings as needed)
}

/**
 * Extend Hono's Context to include decoded JWT payload in `c.req.auth`
 */
export interface UserAuth {
  sub: string; // user_id
  email: string;
  iat: number;
  exp: number;
}

// ============================================================================
// OpenAPI Metadata (for chanfana)
// ============================================================================

export const AuthTags = ['Authentication'] as const;
export const ArticleTags = ['Articles'] as const;
export const SystemTags = ['System'] as const;

// Error codes mapping (for error.code field in ApiError)
export const ErrorCodes = {
  // Auth errors
  INVALID_CREDENTIALS: 'INVALID_CREDENTIALS',
  EMAIL_NOT_VERIFIED: 'EMAIL_NOT_VERIFIED',
  INVALID_TOKEN: 'INVALID_TOKEN',
  TOKEN_EXPIRED: 'TOKEN_EXPIRED',
  REFRESH_TOKEN_REVOKED: 'REFRESH_TOKEN_REVOKED',
  OTP_INVALID: 'OTP_INVALID',
  OTP_EXPIRED: 'OTP_EXPIRED',
  OTP_ALREADY_USED: 'OTP_ALREADY_USED',
  RATE_LIMIT_EXCEEDED: 'RATE_LIMIT_EXCEEDED',
  // Article errors
  ARTICLE_NOT_FOUND: 'ARTICLE_NOT_FOUND',
  ARTICLE_NOT_AUTHOR: 'ARTICLE_NOT_AUTHOR',
  ARTICLE_ALREADY_PUBLISHED: 'ARTICLE_ALREADY_PUBLISHED',
  // System errors
  VALIDATION_ERROR: 'VALIDATION_ERROR',
  INTERNAL_ERROR: 'INTERNAL_ERROR',
  SERVICE_UNAVAILABLE: 'SERVICE_UNAVAILABLE',
} as const;

// ============================================================================
// Export Summary
// ============================================================================

/**
 * Contract Version: 1.0.0
 * Generated: 2025-06-20
 * Response Format: Unified { success, code, message, data } for success; { success, code, message, errors? } for errors
 *
 * This file defines the complete API contract for:
 *
 * POST   /api/auth/signup           → ApiSuccess<AuthSuccessData> (201)
 * POST   /api/auth/verify-otp       → EmptySuccess (200)
 * POST   /api/auth/signin           → ApiSuccess<AuthSuccessData> (200)
 * POST   /api/auth/refresh          → ApiSuccess<AuthSuccessData> (200)
 * POST   /api/auth/logout           → EmptySuccess (204)
 * POST   /api/auth/forgot-password  → EmptySuccess (200)
 * POST   /api/auth/reset-password   → EmptySuccess (200)
 * GET    /api/me                    → ApiSuccess<MeSuccessData> (200)
 * PUT    /api/me                    → ApiSuccess<MeSuccessData> (200)
 *
 * POST   /api/articles              → ApiSuccess<CreateArticleData> (201)
 * GET    /api/articles              → PaginatedResponse<ArticleListItemData> (200)
 * GET    /api/articles/:id          → ApiSuccess<ArticleData> (200)
 * PUT    /api/articles/:id          → ApiSuccess<UpdateArticleData> (200)
 * DELETE /api/articles/:id          → EmptySuccess (204)
 *
 * GET    /health                    → ApiSuccess<HealthData> (200)
 *
 * All endpoints are documented in OpenAPI 3.1 via chanfana.
 * Errors follow unified format: { success: false, code, message, errors? }
 */
