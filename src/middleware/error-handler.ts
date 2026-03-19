/**
 * Global Error Handling Middleware
 *
 * Catches all errors and converts to standardized API response format.
 *
 * - AppError → returns { success: false, code, message } with matching HTTP status
 * - ZodError (validation) → returns 422 with field errors
 * - Unknown errors → logs stack, returns 500 generic message
 */

// (already Context)

/**
 * Global error handler - should be the first middleware (catch-all)
 */
export async function errorHandler(c: Context, next: Next): Promise<void> {
	try {
		await next();
	} catch (err: any) {
		const traceId = extractTraceId(c.req.headers);

		// Already formatted ApiError? (unlikely, but handle)
		if (err.success === false) {
			c.res.status = err.code || 500;
			c.json(err);
			return;
		}

		// Custom AppError hierarchy
		if (err instanceof AppError) {
			c.res.status = err.status;
			logError('AppError', {
				trace_id: traceId,
				code: err.code,
				details: err.details,
			});
			// Convert details to errors if it's a Record<string, string[]>, otherwise ignore
			const errors =
				typeof err.details === 'object' && !Array.isArray(err.details)
					? (err.details as Record<string, string[]>)
					: undefined;
			c.res.status = err.status;
			c.json(error(err.status, err.message, errors));
			return;
		}

		// Zod validation errors (usually caught by validation middleware, but catch here)
		if (err instanceof ZodError) {
			const errors: Record<string, string[]> = {};
			for (const issue of err.issues) {
				const field = issue.path.join('.');
				if (!errors[field]) {
					errors[field] = [];
				}
				errors[field].push(issue.message);
			}
			c.res.status = 422;
			logError('Validation error', { trace_id: traceId, errors });
			c.res.status = 422;
			c.json(error(422, 'Validation failed', errors));
			return;
		}

		// Unknown/unexpected error
		c.res.status = 500;
		logError('Unhandled exception', {
			trace_id: traceId,
			error: err.message,
			stack: err.stack,
		});
		// In production, don't leak internal details
		c.res.status = 500;
		c.json(error(500, 'An internal server error occurred'));
	}
}
