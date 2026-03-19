/**
 * @vitest
 */
import { describe, it, expect } from 'vitest';
import { cors } from '@/middleware/cors';
import { Hono } from 'hono';
import { Context } from 'hono';

function createContext(method: string = 'GET', origin?: string): Context {
  const app = new Hono();
  const req = new Request(`http://localhost/`, {
    method,
    headers: origin ? { Origin: origin } : {},
  });
  const c = new Context(app, req);
  (c as any).res = {
    headers: new Headers(),
    status: 200,
    send: async () => {},
  };
  return c;
}

describe('CORS Middleware', () => {
  describe('basic CORS', () => {
    it('should allow origin from allowed list', async () => {
      const middleware = cors({ allowedOrigins: ['http://localhost:3000'] });
      const c = createContext('GET', 'http://localhost:3000');

      await middleware(c, async () => {});
      expect(c.res.headers.get('Access-Control-Allow-Origin')).toBe('http://localhost:3000');
    });

    it('should not set header for non-allowed origin', async () => {
      const middleware = cors({ allowedOrigins: ['http://localhost:3000'] });
      const c = createContext('GET', 'http://evil.com');

      await middleware(c, async () => {});
      expect(c.res.headers.get('Access-Control-Allow-Origin')).toBeNull();
    });
  });

  describe('preflight', () => {
    it('should respond to OPTIONS with correct headers', async () => {
      const middleware = cors({ allowedOrigins: ['http://localhost:3000'] });
      const c = createContext('OPTIONS', 'http://localhost:3000');

      await middleware(c, async () => {});
      expect(c.res.status).toBe(204);
      expect(c.res.headers.get('Access-Control-Allow-Methods')).toContain('GET');
      expect(c.res.headers.get('Access-Control-Allow-Headers')).toContain('Content-Type');
    });

    it('should return 204 without calling next for preflight', async () => {
      const middleware = cors({ allowedOrigins: ['http://localhost:3000'] });
      const c = createContext('OPTIONS', 'http://localhost:3000');

      let nextCalled = false;
      await middleware(c, async () => {
        nextCalled = true;
      });
      expect(nextCalled).toBe(false);
      expect(c.res.status).toBe(204);
    });
  });
});
