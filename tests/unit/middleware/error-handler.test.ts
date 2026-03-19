/**
 * @vitest
 */
import { describe, it, expect } from 'vitest';
import { errorHandler } from '@/middleware/error-handler';
import { AppError } from '@/lib/errors';
import { Hono } from 'hono';
import { Context } from 'hono';

function createContext(): Context {
  const app = new Hono();
  const c = new Context(app, new Request('http://localhost/'));
  (c as any).res = {
    headers: new Headers(),
    status: 200,
    json: async (data: any, status?: number) => {
      (c as any).jsonResult = { data, status };
      return Promise.resolve({ status, data });
    },
  };
  return c;
}

describe('Error Handler Middleware', () => {
  it('should catch AppError and return proper response', async () => {
    const middleware = errorHandler;
    const c = createContext();

    // Simulate throwing an AppError during next()
    const next = async () => {
      throw new AppError(404, 'NOT_FOUND', 'Resource not found');
    };

    await middleware(c, next);

    const result = (c as any).jsonResult;
    expect(result.status).toBe(404);
    expect(result.data.success).toBe(false);
    expect(result.data.code).toBe('NOT_FOUND');
  });

  it('should catch unknown errors and return 500', async () => {
    const middleware = errorHandler;
    const c = createContext();

    const next = async () => {
      throw new Error('Unexpected error');
    };

    await middleware(c, next);

    const result = (c as any).jsonResult;
    expect(result.status).toBe(500);
    expect(result.data.success).toBe(false);
    expect(result.data.code).toBe('INTERNAL_ERROR');
  });
});
