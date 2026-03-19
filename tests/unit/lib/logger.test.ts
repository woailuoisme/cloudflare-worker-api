/**
 * @vitest
 */
import { describe, expect, it, vi } from 'vitest';
import { debug, error, extractTraceId, info, log, warn } from '@/lib/logger';

describe('Logger', () => {
	describe('log', () => {
		it('should produce valid JSON with timestamp', () => {
			const spy = vi.spyOn(console, 'log').mockImplementation(() => {});
			log({ level: 'info', message: 'test' });
			expect(spy).toHaveBeenCalledOnce();
			const parsed = JSON.parse(String(spy.mock.calls[0]?.[0]));
			expect(parsed).toHaveProperty('timestamp');
			expect(parsed.level).toBe('info');
			expect(parsed.msg).toBe('test');
			spy.mockRestore();
		});

		it('should include extra context', () => {
			const spy = vi.spyOn(console, 'log').mockImplementation(() => {});
			log({ level: 'info', message: 'test', user_id: '123' });
			const parsed = JSON.parse(String(spy.mock.calls[0]?.[0]));
			expect(parsed.user_id).toBe('123');
			spy.mockRestore();
		});
	});

	describe('info', () => {
		it('should create info level log', () => {
			const spy = vi.spyOn(console, 'log').mockImplementation(() => {});
			info('hello world');
			const parsed = JSON.parse(String(spy.mock.calls[0]?.[0]));
			expect(parsed.level).toBe('info');
			expect(parsed.msg).toBe('hello world');
			spy.mockRestore();
		});
	});

	describe('error', () => {
		it('should create error level log', () => {
			const spy = vi.spyOn(console, 'log').mockImplementation(() => {});
			error('something went wrong');
			const parsed = JSON.parse(String(spy.mock.calls[0]?.[0]));
			expect(parsed.level).toBe('error');
			spy.mockRestore();
		});
	});

	describe('warn', () => {
		it('should create warn level log', () => {
			const spy = vi.spyOn(console, 'log').mockImplementation(() => {});
			warn('be careful');
			const parsed = JSON.parse(String(spy.mock.calls[0]?.[0]));
			expect(parsed.level).toBe('warn');
			spy.mockRestore();
		});
	});

	describe('debug', () => {
		it('should create debug level log', () => {
			const spy = vi.spyOn(console, 'log').mockImplementation(() => {});
			debug('debug info');
			const parsed = JSON.parse(String(spy.mock.calls[0]?.[0]));
			expect(parsed.level).toBe('debug');
			spy.mockRestore();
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
			expect(traceId).toMatch(
				/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/
			);
		});
	});
});
