/**
 * @vitest
 */
import { describe, it, expect } from 'vitest';
import {
  AppError,
  InvalidCredentialsError,
  EmailNotVerifiedError,
  TokenExpiredError,
  RateLimitExceededError,
  ArticleNotFoundError,
  ValidationError,
} from '@/lib/errors';

describe('Errors', () => {
  describe('AppError', () => {
    it('should have correct properties', () => {
      const err = new AppError(404, 'NOT_FOUND', 'Resource not found');
      expect(err.status).toBe(404);
      expect(err.code).toBe('NOT_FOUND');
      expect(err.message).toBe('Resource not found');
      expect(err.name).toBe('AppError');
    });

    it('should serialize to JSON', () => {
      const err = new AppError(400, 'BAD_REQUEST', 'Invalid input', { field: 'error' });
      expect(err.toJSON()).toEqual({
        success: false,
        code: 'BAD_REQUEST',
        message: 'Invalid input',
        details: { field: 'error' },
      });
    });
  });

  describe('Specific Error Classes', () => {
    it('InvalidCredentialsError should have 401 and correct code', () => {
      const err = new InvalidCredentialsError();
      expect(err.status).toBe(401);
      expect(err.code).toBe('INVALID_CREDENTIALS');
      expect(err.name).toBe('InvalidCredentialsError');
    });

    it('EmailNotVerifiedError should have 403', () => {
      const err = new EmailNotVerifiedError();
      expect(err.status).toBe(403);
      expect(err.code).toBe('EMAIL_NOT_VERIFIED');
    });

    it('TokenExpiredError should have 401', () => {
      const err = new TokenExpiredError();
      expect(err.status).toBe(401);
      expect(err.code).toBe('TOKEN_EXPIRED');
    });

    it('RateLimitExceededError should include retry_after', () => {
      const err = new RateLimitExceededError(60);
      expect(err.status).toBe(429);
      expect(err.code).toBe('RATE_LIMIT_EXCEEDED');
      expect(err.details?.retry_after).toBe(60);
    });

    it('ArticleNotFoundError should have 404', () => {
      const err = new ArticleNotFoundError();
      expect(err.status).toBe(404);
      expect(err.code).toBe('ARTICLE_NOT_FOUND');
    });

    it('ValidationError should include errors field', () => {
      const errors = { email: ['required'] };
      const err = new ValidationError('Invalid data', errors);
      expect(err.status).toBe(422);
      expect(err.code).toBe('VALIDATION_ERROR');
      expect(err.details).toEqual(errors);
    });
  });
});
