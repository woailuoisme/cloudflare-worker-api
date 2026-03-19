/**
 * @vitest
 */
import { describe, it, expect } from 'vitest';
import { generateSecureToken, generateNumericOTP, generateUUID } from '@/utils/generate-token';

describe('Utils', () => {
  describe('generateSecureToken', () => {
    it('should generate 64-char hex string by default', () => {
      const token = generateSecureToken();
      expect(token).toHaveLength(64);
      expect(/^[0-9a-f]+$/.test(token)).toBe(true);
    });

    it('should generate custom length', () => {
      const token = generateSecureToken(16);
      expect(token).toHaveLength(32); // 16 bytes => 32 hex chars
    });

    it('should generate unique tokens', () => {
      const tokens = new Set();
      for (let i = 0; i < 100; i++) {
        tokens.add(generateSecureToken());
      }
      expect(tokens.size).toBe(100);
    });
  });

  describe('generateNumericOTP', () => {
    it('should generate 6-digit string by default', () => {
      const otp = generateNumericOTP();
      expect(otp).toHaveLength(6);
      expect(/^\d{6}$/.test(otp)).toBe(true);
    });

    it('should generate correct length', () => {
      const otp = generateNumericOTP(4);
      expect(otp).toHaveLength(4);
    });
  });

  describe('generateUUID', () => {
    it('should generate valid UUID v4', () => {
      const uuid = generateUUID();
      expect(uuid).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    });

    it('should generate unique UUIDs', () => {
      const uuids = new Set();
      for (let i = 0; i < 100; i++) {
        uuids.add(generateUUID());
      }
      expect(uuids.size).toBe(100);
    });
  });
});
