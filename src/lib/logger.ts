/**
 * Structured JSON Logger
 *
 * Logs in JSON format for easy parsing.
 * Supports trace_id propagation for request tracing.
 */

export interface LogContext {
	trace_id?: string;
	user_id?: string;
	endpoint?: string;
	method?: string;
	duration_ms?: number;
	level: 'info' | 'error' | 'warn' | 'debug';
	message: string;
	[key: string]: any;
}

/**
 * Create a log entry
 */
export function log(context: LogContext): string {
	const {
		timestamp = new Date().toISOString(),
		level,
		message,
		...rest
	} = context;

	const logEntry = {
		timestamp,
		level,
		message,
		...rest,
	};

	return JSON.stringify(logEntry);
}

/**
 * Info level logger
 */
export function info(
	message: string,
	context: Omit<LogContext, 'level' | 'message'> = {}
): string {
	return log({ ...context, level: 'info', message });
}

/**
 * Error level logger
 */
export function error(
	message: string,
	context: Omit<LogContext, 'level' | 'message'> = {}
): string {
	return log({ ...context, level: 'error', message });
}

/**
 * Warn level logger
 */
export function warn(
	message: string,
	context: Omit<LogContext, 'level' | 'message'> = {}
): string {
	return log({ ...context, level: 'warn', message });
}

/**
 * Debug level logger
 */
export function debug(
	message: string,
	context: Omit<LogContext, 'level' | 'message'> = {}
): string {
	return log({ ...context, level: 'debug', message });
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
