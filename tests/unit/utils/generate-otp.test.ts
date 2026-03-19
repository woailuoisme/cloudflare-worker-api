/**
 * @vitest
 */
import { describe, it, expect } from 'vitest';
import { generateOTP, getOTPExpiration, isOTPExpired } from '@/utils/generate-otp';

describe('OTP Utils', () => {
  describe('generateOTP', () => {
    it('should generate 6-digit string', () => {
      const otp = generateOTP();
      expect(otp).toMatch(/^\d{6}$/);
    });

    it('should generate unique otps', () => {
      const set = new Set();
      for (let i = 0; i < 100; i++) {
        set.add(generateOTP());
      }
      expect(set.size).toBe(100);
    });
  });

  describe('getOTPExpiration', () => {
    it('should return datetime ~10 minutes in the future', () => {
      const expiresAt = getOTPExpiration();
      const diff = expiresAt.getTime() - Date.now();
      expect(diff).toBeGreaterThan(9 * 60 * 1000); // >9 min
      expect(diff).toBeLessThan(11 * 60 * 1000); // <11 min
    });
  });

  describe('isOTPExpired', () => {
    it('should return false for future date', () => {
      const future = new Date(Date.now() + 60000);
      expect(isOTPExpired(future)).toBe(false);
    });

    it('should return true for past date', () => {
      const past = new Date(Date.now() - 60000);
      expect(isOTPExpired(past)).toBe(true);
    });
  });
});
