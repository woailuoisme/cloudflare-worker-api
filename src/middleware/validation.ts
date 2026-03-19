/**
 * Validation Middleware
 *
 * Wraps Zod schema validation for request body and query params.
 * Sends 422 response with field-level errors on validation failure.
 */

import type { Context, Next } from 'hono';
import type { z } from 'zod';
import { validationError } from '@/lib/response';

export interface ValidationOptions<T extends z.ZodType> {
	schema: T;
	source: 'body' | 'query' | 'params';
}

/**
 * Create a validation middleware for a given schema
 */
export function validate<T extends z.ZodType>(options: ValidationOptions<T>) {
	return async (c: Context, next: Next) => {
		const { schema, source } = options;

		let data: any;
		try {
			switch (source) {
				case 'body':
					data = await c.req.json();
					break;
				case 'query':
					data = c.req.query();
					break;
				case 'params':
					data = c.req.param();
					break;
			}
		} catch (_error) {
			// JSON parsing error
			c.res.headers.set('Content-Type', 'application/json');
			c.res.status = 400;
			c.json(validationError({}, 'Invalid request body: must be valid JSON'));
			return;
		}

		const result = schema.safeParse(data);
		if (!result.success) {
			// Format Zod errors into Record<string, string[]>
			const errors: Record<string, string[]> = {};
			for (const issue of result.error.issues) {
				const field = issue.path.join('.');
				const message = issue.message;
				if (!errors[field]) {
					errors[field] = [];
				}
				errors[field].push(message);
			}

			c.res.headers.set('Content-Type', 'application/json');
			c.res.status = 422;
			c.json(validationError(errors));
			return;
		}

		// Attach validated data to context for downstream use
		(c as any).validated = result.data;
		await next();
	};
}

/**
 * Helper: validate body
 */
export function validateBody<T extends z.ZodType>(schema: T) {
	return validate({ schema, source: 'body' });
}

/**
 * Helper: validate query
 */
export function validateQuery<T extends z.ZodType>(schema: T) {
	return validate({ schema, source: 'query' });
}

/**
 * Helper: validate params
 */
export function validateParams<T extends z.ZodType>(schema: T) {
	return validate({ schema, source: 'params' });
}
