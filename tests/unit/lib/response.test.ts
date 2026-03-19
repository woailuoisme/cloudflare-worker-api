/**
 * @vitest
 */
import { describe, it, expect } from 'vitest';
import { success, error, paginated, created, noContent, validationError } from '@/lib/response';

describe('Response Helpers', () => {
  describe('success', () => {
    it('should create success response with default values', () => {
      const result = success({ foo: 'bar' });
      expect(result).toEqual({
        success: true,
        code: 200,
        message: 'Success',
        data: { foo: 'bar' },
      });
    });

    it('should allow custom code and message', () => {
      const result = success({ ok: true }, 201, 'Created');
      expect(result.code).toBe(201);
      expect(result.message).toBe('Created');
    });
  });

  describe('error', () => {
    it('should create error response without errors field', () => {
      const result = error(404, 'Not found');
      expect(result).toEqual({
        success: false,
        code: 404,
        message: 'Not found',
      });
    });

    it('should include errors field when provided', () => {
      const errors = { email: ['Invalid email format'] };
      const result = error(422, 'Validation failed', errors);
      expect(result.errors).toEqual(errors);
    });
  });

  describe('paginated', () => {
    it('should calculate pagination meta correctly', () => {
      const items = [1, 2, 3, 4, 5];
      const result = paginated(items, 1, 10, 25);
      expect(result.data.meta).toEqual({
        current_page: 1,
        per_page: 10,
        last_page: 3,
        has_more: true,
        total: 25,
        from: 1,
        to: 5,
      });
    });

    it('should handle last page correctly', () => {
      const items = [1, 2, 3];
      const result = paginated(items, 3, 10, 25);
      expect(result.data.meta.has_more).toBe(false);
      expect(result.data.meta.to).toBe(25);
    });

    it('should handle empty items', () => {
      const result = paginated([], 5, 10, 25);
      expect(result.data.meta.from).toBe(0);
      expect(result.data.meta.to).toBe(0);
    });
  });

  describe('created', () => {
    it('should create response with 201 status', () => {
      const result = created({ id: 1 });
      expect(result.code).toBe(201);
      expect(result.message).toBe('Resource created successfully');
    });
  });

  describe('noContent', () => {
    it('should return 204 response', () => {
      const result = noContent();
      expect(result).toEqual({
        success: true,
        code: 204,
        message: 'No Content',
      });
    });
  });

  describe('validationError', () => {
    it('should create 422 error with errors field', () => {
      const errors = { field: ['error1', 'error2'] };
      const result = validationError(errors);
      expect(result.code).toBe(422);
      expect(result.errors).toEqual(errors);
    });
  });
});
