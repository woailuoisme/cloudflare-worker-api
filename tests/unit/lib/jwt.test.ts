/**
 * @vitest
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  signAccessToken,
  verifyAccessToken,
  signRefreshToken,
  verifyRefreshToken,
  isTokenExpired,
} from '@/lib/jwt';

const TEST_SECRET = 'test-secret-32-bytes-long-to-simulate-production!!';

describe('JWT Utilities', () => {
  describe('signAccessToken', () => {
    it('should sign a valid access token', async () => {
      const token = await signAccessToken('user-123', 'test@example.com', TEST_SECRET);
      expect(token).toBeDefined();
      expect(typeof token).toBe('string');
      expect(token.split('.').length).toBe(3); // header.payload.signature
    });

    it('should include user_id and email in payload', async () => {
      const token = await signAccessToken('user-123', 'test@example.com', TEST_SECRET);
      const payload = await verifyAccessToken(token, TEST_SECRET);
      expect(payload.sub).toBe('user-123');
      expect(payload.email).toBe('test@example.com');
    });

    it('should set expiration to ~15 minutes from now', async () => {
      const token = await signAccessToken('user-123', 'test@example.com', TEST_SECRET);
      const payload = await verifyAccessToken(token, TEST_SECRET);
      const now = Math.floor(Date.now() / 1000);
      const expDiff = payload.exp - now;
      expect(expDiff).toBeGreaterThan(14 * 60); // at least 14 minutes
      expect(expDiff).toBeLessThan(16 * 60); // at most 16 minutes
    });
  });

  describe('verifyAccessToken', () => {
    it('should verify valid token', async () => {
      const token = await signAccessToken('user-123', 'test@example.com', TEST_SECRET);
      const payload = await verifyAccessToken(token, TEST_SECRET);
      expect(payload.sub).toBe('user-123');
    });

    it('should throw on invalid token', async () => {
      await expect(verifyAccessToken('invalid.token.here', TEST_SECRET)).rejects.toThrow();
    });

    it('should throw on wrong secret', async () => {
      const token = await signAccessToken('user-123', 'test@example.com', TEST_SECRET);
      await expect(verifyAccessToken(token, 'wrong-secret')).rejects.toThrow();
    });
  });

  describe('signRefreshToken', () => {
    it('should sign a long-lived refresh token', async () => {
      const token = await signRefreshToken('user-123', TEST_SECRET);
      expect(token).toBeDefined();
      const payload = await verifyRefreshToken(token, TEST_SECRET);
      expect(payload.sub).toBe('user-123');
    });

    it('should set expiration to ~7 days from now', async () => {
      const token = await signRefreshToken('user-123', TEST_SECRET);
      const payload = await verifyRefreshToken(token, TEST_SECRET);
      const now = Math.floor(Date.now() / 1000);
      const expDiff = payload.exp - now;
      expect(expDiff).toBeGreaterThan(6 * 24 * 60 * 60); // at least 6 days
      expect(expDiff).toBeLessThan(8 * 24 * 60 * 60); // at most 8 days
    });
  });

  describe('isTokenExpired', () => {
    it('should return false for future expiration', () => {
      const futureExp = Math.floor(Date.now() / 1000) + 3600;
      expect(isTokenExpired({ exp: futureExp })).toBe(false);
    });

    it('should return true for past expiration', () => {
      const pastExp = Math.floor(Date.now() / 1000) - 3600;
      expect(isTokenExpired({ exp: pastExp })).toBe(true);
    });
  });
});
