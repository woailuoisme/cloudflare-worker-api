/**
 * Custom Assertions for API Testing
 *
 * Extends Vitest's expect with custom matchers for API testing.
 */

import { Response } from 'node-fetch';
import { UserData, ArticleData } from './factory';

/**
 * Assert that a response has a successful structure
 */
export function assertSuccessResponse(
	body: any,
	expectedData?: any,
	message?: string
): void {
	expect(body, `Success response - ${message}`).toMatchObject({
		success: true,
		code: expect.any(Number),
		message: expect.any(String),
	});

	if (expectedData !== undefined) {
		expect(body.data, `Response data - ${message}`).toEqual(expectedData);
	}

	// Verify HTTP success status code is in range
	expect(body.code).toBeGreaterThanOrEqual(200);
	expect(body.code).toBeLessThan(300);
}

/**
 * Assert that a response is an error
 */
export function assertErrorResponse(
	body: any,
	expectedCode: number,
	errorCode?: string,
	message?: string
): void {
	expect(body, `Error response - ${message}`).toMatchObject({
		success: false,
		code: expectedCode,
		message: expect.any(String),
	});

	if (errorCode) {
		expect(body.code, `Error code - ${message}`).toBe(errorCode);
	}

	// Verify HTTP error status code
	expect(body.code).toBeGreaterThanOrEqual(400);
	expect(body.code).toBeLessThan(600);
}

/**
 * Assert that a response is unauthorized (401)
 */
export function assertUnauthorized(body: any, message?: string): void {
	assertErrorResponse(body, 401, 'UNAUTHORIZED', message);
}

/**
 * Assert that a response is a validation error (422)
 */
export function assertValidationError(
	body: any,
	fieldErrors?: Record<string, string[]>,
	message?: string
): void {
	assertErrorResponse(body, 422, 'VALIDATION_ERROR', message);

	if (fieldErrors) {
		expect(body.errors, `Field errors - ${message}`).toEqual(fieldErrors);
	} else {
		expect(body.errors).toBeDefined();
	}
}

/**
 * Assert that a response has pagination metadata
 */
export function assertPaginatedResponse(
	body: any,
	expectedItemsCount?: number,
	message?: string
): void {
	assertSuccessResponse(body, undefined, message);

	expect(body.data, `Paginated data - ${message}`).toMatchObject({
		items: expect.any(Array),
		meta: expect.any(Object),
	});

	expect(body.data.meta).toMatchObject({
		current_page: expect.any(Number),
		per_page: expect.any(Number),
		total: expect.any(Number),
		has_more: expect.any(Boolean),
	});

	if (expectedItemsCount !== undefined) {
		expect(body.data.items).toHaveLength(expectedItemsCount);
	}
}

/**
 * Assert that a user object has expected structure
 */
export function assertUserStructure(user: any, overrides?: Partial<UserData>): void {
	expect(user).toMatchObject({
		id: expect.any(String),
		email: expect.any(String),
		email_verified: overrides.email_verified ?? expect.any(Boolean),
		name: overrides.name ?? expect.any(String),
		avatar_url: expect.any(String).orUndefined(),
		created_at: expect.any(String),
		updated_at: expect.any(String),
	});

	// Password hash should not be included
	expect(user).not.toHaveProperty('password_hash');
}

/**
 * Assert that an article object has expected structure
 */
export function assertArticleStructure(
	article: any,
	overrides?: Partial<ArticleData>
): void {
	expect(article).toMatchObject({
		id: expect.any(String),
		user_id: expect.any(String),
		title: expect.any(String),
		slug: expect.any(String),
		content: expect.any(String),
		excerpt: expect.any(String).orUndefined(),
		status: expect.any(String),
		published_at: expect.any(String).orUndefined(),
		created_at: expect.any(String),
		updated_at: expect.any(String),
	});

	if (overrides.status) {
		expect(article.status).toBe(overrides.status);
	}
}

/**
 * Assert that response has specific headers
 */
export function assertHasHeaders(
	response: Response,
	expectedHeaders: Record<string, string>
): void {
	for (const [key, value] of Object.entries(expectedHeaders)) {
		expect(response.headers.get(key), `Header: ${key}`).toBe(value);
	}
}

/**
 * Assert that JWT token has correct structure
 */
export function assertValidJWT(token: string): void {
	expect(token).toBeTypeOf('string');
	const parts = token.split('.');
	expect(parts).toHaveLength(3);

	// Each part should be base64 encoded
	parts.forEach((part, index) => {
		expect(part, `JWT part ${index}`).toMatch(/^[A-Za-z0-9_-]+$/);
	});
}

/**
 * Assert that refresh token rotation occurred
 */
export function assertRefreshTokenRotated(
	oldRefreshToken: string,
	newRefreshToken: string
): void {
	expect(newRefreshToken).not.toBe(oldRefreshToken);
	assertValidJWT(newRefreshToken);
}

