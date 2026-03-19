/**
 * Request Logging Middleware
 *
 * Logs structured JSON for each request:
 * - timestamp
 * - level (info/error)
 * - trace_id
 * - user_id (if authenticated)
 * - method, path, status
 * - duration_ms
 */

import type { Context, Next } from 'hono';
import { extractTraceId, info as logInfo } from '@/lib/logger';

export async function logging(c: Context, next: Next): Promise<void> {
	const traceId = extractTraceId(c.req.headers);
	const startTime = Date.now();

	// Attach trace_id to context for downstream use
	(c as any).trace_id = traceId;

	try {
		await next();
	} finally {
		const duration = Date.now() - startTime;
		const user_id = (c.req as any).auth?.sub || null;
		const status = c.res.status;

		const logEntry = {
			timestamp: new Date().toISOString(),
			level: status >= 400 ? 'error' : 'info',
			trace_id: traceId,
			user_id,
			method: c.req.method,
			path: c.req.path,
			status,
			duration_ms: duration,
		};

		logInfo('Request logged', logEntry);
	}
}
