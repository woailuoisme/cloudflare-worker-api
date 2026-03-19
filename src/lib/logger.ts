/**
 * Structured JSON Logger (pino)
 *
 * Logs in JSON format for easy parsing.
 * Supports trace_id propagation for request tracing.
 */

import dayjs from 'dayjs';
import pino from 'pino';

interface LogContext {
	trace_id?: string;
	user_id?: string;
	endpoint?: string;
	method?: string;
	duration_ms?: number;
	level: 'info' | 'error' | 'warn' | 'debug';
	message: string;
	timestamp?: string;
	[key: string]: any;
}

const logger = pino({
	base: null,
	timestamp: () => `,"timestamp":"${dayjs().toISOString()}"`,
	browser: {
		asObject: true,
	},
});

/**
 * Create a log entry
 */
export function log(context: LogContext): void {
	const { level, message, timestamp, ...rest } = context;
	const extra =
		timestamp === undefined ? rest : { ...rest, timestamp: timestamp };
	logger[level](extra, message);
}

/**
 * Info level logger
 */
export function info(
	message: string,
	context: Omit<LogContext, 'level' | 'message'> = {}
): void {
	log({ ...context, level: 'info', message });
}

/**
 * Error level logger
 */
export function error(
	message: string,
	context: Omit<LogContext, 'level' | 'message'> = {}
): void {
	log({ ...context, level: 'error', message });
}

/**
 * Warn level logger
 */
export function warn(
	message: string,
	context: Omit<LogContext, 'level' | 'message'> = {}
): void {
	log({ ...context, level: 'warn', message });
}

/**
 * Debug level logger
 */
export function debug(
	message: string,
	context: Omit<LogContext, 'level' | 'message'> = {}
): void {
	log({ ...context, level: 'debug', message });
}

/**
 * Extract or generate trace_id from request headers
 */
export function extractTraceId(headers: Headers): string {
	const existing = headers.get('X-Trace-ID');
	if (existing) {
		return existing;
	}

	// Generate a new trace ID (UUID v4)
	return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
		const r = (Math.random() * 16) | 0;
		const v = c === 'x' ? r : (r & 0x3) | 0x8;
		return v.toString(16);
	});
}
