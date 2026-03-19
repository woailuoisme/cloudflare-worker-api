/**
 * @vitest
 */
import { describe, it, expect } from 'vitest';
import {
  SignupSchema,
  SigninSchema,
  VerifyOTPSchema,
  RefreshTokenSchema,
  ForgotPasswordSchema,
  ResetPasswordSchema,
  UpdateProfileSchema,
} from '@/contracts/api.contract';
import { z } from 'zod';

describe('API Contract Schemas', () => {
  describe('SignupSchema', () => {
    it('accepts valid data', () => {
      const data = {
        email: 'test@example.com',
        password: 'Str0ng!Pass123',
        name: 'Test User',
      };
      expect(SignupSchema.parse(data)).toEqual(data);
    });

    it('rejects invalid email', () => {
      const result = SignupSchema.safeParse({ email: 'invalid', password: 'Pass123!' });
      expect(result.success).toBe(false);
    });

    it('rejects weak password', () => {
      const result = SignupSchema.safeParse({ email: 'test@example.com', password: 'weak' });
      expect(result.success).toBe(false);
    });

    it('allows optional name', () => {
      const data = { email: 'test@example.com', password: 'Str0ng!Pass123' };
      expect(SignupSchema.parse(data)).toEqual(data);
    });
  });

  describe('SigninSchema', () => {
    it('accepts valid data', () => {
      expect(SigninSchema.parse({ email: 'test@example.com', password: 'any' })).toBeDefined();
    });

    it('rejects empty password', () => {
      expect(SigninSchema.safeParse({ email: 'test@example.com', password: '' })).toBe(false);
    });
  });

  describe('VerifyOTPSchema', () => {
    it('accepts valid 6-digit OTP', () => {
      expect(VerifyOTPSchema.parse({ email: 'test@example.com', otp: '123456' })).toBeDefined();
    });

    it('rejects non-6-digit OTP', () => {
      expect(VerifyOTPSchema.safeParse({ email: 'test@example.com', otp: '12345' })).toBe(false);
    });
  });

  describe('ForgotPasswordSchema', () => {
    it('accepts valid email', () => {
      expect(ForgotPasswordSchema.parse({ email: 'test@example.com' })).toBeDefined();
    });
  });

  describe('ResetPasswordSchema', () => {
    it('accepts valid data', () => {
      const data = { email: 'test@example.com', otp: '123456', new_password: 'NewStr0ng!Pass' };
      expect(ResetPasswordSchema.parse(data)).toEqual(data);
    });
  });

  describe('UpdateProfileSchema', () => {
    it('accepts optional fields', () => {
      const data = { name: 'New Name', avatar_url: 'https://example.com/avatar.jpg' };
      expect(UpdateProfileSchema.parse(data)).toEqual(data);
    });

    it('accepts empty object', () => {
      expect(UpdateProfileSchema.parse({})).toEqual({});
    });
  });
});
