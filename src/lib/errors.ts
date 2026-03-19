/**
 * Custom Error Classes
 *
 * All service layer errors should extend AppError.
 * These errors integrate with the global error handler middleware.
 */

export class AppError extends Error {
	public readonly status: number;
	public readonly code: string;
	public readonly details?: any;

	constructor(status: number, code: string, message: string, details?: any) {
		super(message);
		this.name = 'AppError';
		this.status = status;
		this.code = code;
		this.details = details;
	}

	toJSON() {
		return {
			success: false,
			code: this.code,
			message: this.message,
			...(this.details && { details: this.details }),
		};
	}
}

// Authentication errors
export class InvalidCredentialsError extends AppError {
	constructor(message = 'Invalid email or password') {
		super(401, 'INVALID_CREDENTIALS', message);
		this.name = 'InvalidCredentialsError';
	}
}

export class EmailNotVerifiedError extends AppError {
	constructor(message = 'Please verify your email before proceeding') {
		super(403, 'EMAIL_NOT_VERIFIED', message);
		this.name = 'EmailNotVerifiedError';
	}
}

export class InvalidTokenError extends AppError {
	constructor(message = 'Invalid access token') {
		super(401, 'INVALID_TOKEN', message);
		this.name = 'InvalidTokenError';
	}
}

export class TokenExpiredError extends AppError {
	constructor(message = 'Access token has expired') {
		super(401, 'TOKEN_EXPIRED', message);
		this.name = 'TokenExpiredError';
	}
}

export class RefreshTokenRevokedError extends AppError {
	constructor(message = 'Refresh token has been revoked') {
		super(401, 'REFRESH_TOKEN_REVOKED', message);
		this.name = 'RefreshTokenRevokedError';
	}
}

export class OTPInvalidError extends AppError {
	constructor(message = 'Invalid OTP code') {
		super(400, 'OTP_INVALID', message);
		this.name = 'OTPInvalidError';
	}
}

export class OTPExpiredError extends AppError {
	constructor(message = 'OTP code has expired') {
		super(400, 'OTP_EXPIRED', message);
		this.name = 'OTPExpiredError';
	}
}

export class OTPAlreadyUsedError extends AppError {
	constructor(message = 'OTP code has already been used') {
		super(400, 'OTP_ALREADY_USED', message);
		this.name = 'OTPAlreadyUsedError';
	}
}

export class RateLimitExceededError extends AppError {
	constructor(retryAfter: number, message?: string) {
		super(
			429,
			'RATE_LIMIT_EXCEEDED',
			message || 'Too many requests. Please try again later.',
			{ retry_after: retryAfter }
		);
		this.name = 'RateLimitExceededError';
	}
}

// Article errors
export class ArticleNotFoundError extends AppError {
	constructor(message = 'Article not found') {
		super(404, 'ARTICLE_NOT_FOUND', message);
		this.name = 'ArticleNotFoundError';
	}
}

export class ArticleNotAuthorError extends AppError {
	constructor(message = 'You are not the author of this article') {
		super(403, 'ARTICLE_NOT_AUTHOR', message);
		this.name = 'ArticleNotAuthorError';
	}
}

export class ArticleAlreadyPublishedError extends AppError {
	constructor(message = 'Article is already published') {
		super(400, 'ARTICLE_ALREADY_PUBLISHED', message);
		this.name = 'ArticleAlreadyPublishedError';
	}
}

// System errors (less common)
export class ValidationError extends AppError {
	constructor(
		message = 'Validation failed',
		errors?: Record<string, string[]>
	) {
		super(422, 'VALIDATION_ERROR', message, errors);
		this.name = 'ValidationError';
	}
}

export class InternalServerError extends AppError {
	constructor(message = 'An internal server error occurred') {
		super(500, 'INTERNAL_ERROR', message);
		this.name = 'InternalServerError';
	}
}

export class ServiceUnavailableError extends AppError {
	constructor(message = 'Service temporarily unavailable') {
		super(503, 'SERVICE_UNAVAILABLE', message);
		this.name = 'ServiceUnavailableError';
	}
}
