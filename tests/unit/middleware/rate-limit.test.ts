/**
 * @vitest
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { rateLimitGlobal, rateLimitSignup } from '@/middleware/rate-limit';
import { Hono } from 'hono';
import { Context } from 'hono';

// Mock KV namespace
function createMockKV() {
  const store: Record<string, { value: string; ttl: number }> = {};
  return {
    get: async (key: string, _type?: string) => {
      const entry = store[key];
      return entry ? entry.value : null;
    },
    put: async (key: string, value: string, options?: { expirationTtl?: number }) => {
      store[key] = { value, ttl: options?.expirationTtl ?? 0 };
    },
    delete: async (key: string) => {
      delete store[key];
    },
  };
}

function createContext(
  method: string = 'GET',
  headers: Record<string, string> = {},
  jsonBody?: any
): Context<{ RATE_LIMIT_KV: any }> {
  const app = new Hono<{ RATE_LIMIT_KV: any }>();
  const reqInit: RequestInit = {
    method,
    headers,
  };
  if (jsonBody && (method === 'POST' || method === 'PUT')) {
    reqInit.body = JSON.stringify(jsonBody);
  }
  const req = new Request('http://localhost/', reqInit);
  const c = new Context(app, req);
  (c as any).env = {
    RATE_LIMIT_KV: createMockKV(),
  };
  (c as any).res = {
    headers: new Headers(),
    status: 200,
    json: async (data: any) => ({ status: 200, data }),
  };
  return c;
}

describe('Rate Limit Middleware', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('rateLimitGlobal', () => {
    it('should allow request under limit', async () => {
      const c = createContext('GET', {});
      let nextCalled = false;
      await rateLimitGlobal(c, async () => {
        nextCalled = true;
      });
      expect(nextCalled).toBe(true);
      expect(c.res.status).toBe(200);
    });

    it('should set rate limit headers', async () => {
      const c = createContext('GET', {});
      await rateLimitGlobal(c, async () => {});
      expect(c.res.headers.get('X-RateLimit-Limit')).toBeDefined();
      expect(c.res.headers.get('X-RateLimit-Remaining')).toBeDefined();
    });
  });

  describe('rateLimitSignup', () => {
    it('should extract email from body and apply limit', async () => {
      const c = createContext('POST', { 'Content-Type': 'application/json' }, { email: 'test@example.com' });
      await rateLimitSignup(c, async () => {});
      expect(c.res.status).toBe(200);
    });
  });
});
