/**
 * @vitest
 */
import { describe, it, expect } from 'vitest';
import {
  hashPassword,
  comparePassword,
  getHashCost,
  isPasswordStrong,
} from '@/lib/bcrypt';

describe('bcrypt', () => {
  describe('hashPassword', () => {
    it('should create a bcrypt hash', async () => {
      const hash = await hashPassword('MyPass123!');
      expect(hash).toMatch(/^\$2[aby]\$\d+\$/);
    });

    it('should use default cost 11', async () => {
      const hash = await hashPassword('test');
      expect(getHashCost(hash)).toBe(11);
    });

    it('should allow custom cost', async () => {
      const hash = await hashPassword('test', 10);
      expect(getHashCost(hash)).toBe(10);
    });
  });

  describe('comparePassword', () => {
    it('should verify correct password', async () => {
      const hash = await hashPassword('MySecret123!');
      expect(await comparePassword('MySecret123!', hash)).toBe(true);
    });

    it('should reject incorrect password', async () => {
      const hash = await hashPassword('MySecret123!');
      expect(await comparePassword('WrongPass', hash)).toBe(false);
    });
  });

  describe('isPasswordStrong', () => {
    it('should accept strong password', () => {
      const result = isPasswordStrong('Str0ng!Pass123');
      expect(result.valid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    it('should reject short password', () => {
      const result = isPasswordStrong('Short1!');
      expect(result.valid).toBe(false);
      expect(result.errors).toContain('Password must be at least 8 characters');
    });

    it('should check all requirements', () => {
      const result = isPasswordStrong('weak');
      expect(result.valid).toBe(false);
      expect(result.errors).toHaveLength(4);
    });
  });
});
