/**
 * Unified Response Format Helpers
 *
 * All API responses must follow the standard format:
 * - Success: { success: true, code: number, message: string, data: T }
 * - Error:   { success: false, code: number, message: string, errors?: Record<string, string[]> }
 * - Paginated: { success: true, code: 200, message, data: { items: T[], meta: PaginationMeta } }
 */

import type { Context } from 'hono';
import type {
	ApiError,
	ApiSuccess,
	PaginatedResponse,
	PaginationMeta,
} from '../contracts/api.contract';

/**
 * Create a successful response
 */
export function success<T>(
	data: T,
	code = 200,
	message = 'Success'
): ApiSuccess<T> {
	return {
		success: true,
		code,
		message,
		data,
	};
}

/**
 * Create an error response
 */
export function error(
	code: number,
	message: string,
	errors?: Record<string, string[]>
): ApiError {
	return {
		success: false,
		code,
		message,
		...(errors && { errors }),
	};
}

/**
 * Create a paginated response
 */
export function paginated<T>(
	items: T[],
	page: number,
	limit: number,
	total: number
): PaginatedResponse<T> {
	const totalPages = Math.ceil(total / limit);
	const from = (page - 1) * limit + 1;
	const to = Math.min(page * limit, total);

	const meta: PaginationMeta = {
		current_page: page,
		per_page: limit,
		last_page: totalPages,
		has_more: page < totalPages,
		total,
		from: items.length > 0 ? from : 0,
		to: items.length > 0 ? to : 0,
	};

	return {
		success: true,
		code: 200,
		message: 'OK',
		data: {
			items,
			meta,
		},
	};
}

/**
 * Send a success response directly from Hono context
 */
export function sendSuccess<T>(
	c: Context,
	data: T,
	code = 200,
	message = 'Success'
): Response {
	c.res.status = code;
	return c.json(success(data, code, message));
}

/**
 * Send an error response directly from Hono context
 */
export function sendError(
	c: Context,
	code: number,
	message: string,
	errors?: Record<string, string[]>
): Response {
	c.res.status = code;
	return c.json(error(code, message, errors));
}

/**
 * Create a 201 Created response (common for POST)
 */
export function created<T>(
	data: T,
	message = 'Resource created successfully'
): ApiSuccess<T> {
	return success(data, 201, message);
}

/**
 * Create a 204 No Content response
 */
export function noContent(): { success: true; code: 204; message: string } {
	return { success: true, code: 204, message: 'No Content' };
}

/**
 * Create a validation error response (422)
 */
export function validationError(
	errors: Record<string, string[]>,
	message = 'Validation failed'
): ApiError {
	return error(422, message, errors);
}
