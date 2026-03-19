/**
 * @vitest
 */
import { describe, it, expect } from 'vitest';
import { info, error, warn, debug, log, extractTraceId } from '@/lib/logger';

describe('Logger', () => {
  describe('log', () => {
    it('should produce valid JSON with timestamp', () => {
      const result = log({ level: 'info', message: 'test' });
      const parsed = JSON.parse(result);
      expect(parsed).toHaveProperty('timestamp');
      expect(parsed.level).toBe('info');
      expect(parsed.message).toBe('test');
    });

    it('should include extra context', () => {
      const result = log({ level: 'info', message: 'test', user_id: '123' });
      const parsed = JSON.parse(result);
      expect(parsed.user_id).toBe('123');
    });
  });

  describe('info', () => {
    it('should create info level log', () => {
      const result = info('hello world');
      const parsed = JSON.parse(result);
      expect(parsed.level).toBe('info');
      expect(parsed.message).toBe('hello world');
    });
  });

  describe('error', () => {
    it('should create error level log', () => {
      const result = error('something went wrong');
      const parsed = JSON.parse(result);
      expect(parsed.level).toBe('error');
    });
  });

  describe('warn', () => {
    it('should create warn level log', () => {
      const result = warn('be careful');
      const parsed = JSON.parse(result);
      expect(parsed.level).toBe('warn');
    });
  });

  describe('debug', () => {
    it('should create debug level log', () => {
      const result = debug('debug info');
      const parsed = JSON.parse(result);
      expect(parsed.level).toBe('debug');
    });
  });

  describe('extractTraceId', () => {
    it('should return existing X-Trace-ID header', () => {
      const headers = new Headers({ 'X-Trace-ID': 'existing-id' });
      expect(extractTraceId(headers)).toBe('existing-id');
    });

    it('should generate new UUID if header missing', () => {
      const headers = new Headers();
      const traceId = extractTraceId(headers);
      expect(traceId).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    });
  });
});
