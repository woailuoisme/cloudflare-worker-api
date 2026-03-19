/**
 * Test Helpers - Setup and Utilities
 *
 * Provides factory functions for creating test workers and custom assertions.
 */

import { expect } from 'vitest';
import { Miniflare } from 'miniflare';
import type { Env } from '@/contracts/api.contract';

/**
 * Create a fresh Miniflare instance for test suites
 */
export async function createTestEnv(overrides?: Partial<Env>) {
	const miniflare = new Miniflare({
		modules: true,
		buildOptions: {
			tsconfig: './tsconfig.json',
		},
		wranglerConfig: {
			name: 'test-worker',
			main: './src/index.ts',
			compatibility_date: '2026-03-12',
			compatibility_flags: ['nodejs_compat'],
			d1Databases: [
				{
					binding: 'AUTH_DB',
					databaseName: 'worker-auth-db-test',
					migrations: ['./migrations/001_initial.sql'],
				},
			],
			kvNamespaces: [
				{
					binding: 'RATE_LIMIT_KV',
				},
			],
			vars: {
				JWT_SECRET: 'test-secret-key-32-bytes-long-1234567890',
				ALLOWED_ORIGINS: 'http://localhost:8787,http://test.local',
				NODE_ENV: 'test',
				...overrides,
			},
		},
		persisted: false,
	});

	const env = await miniflare.getBindings() as Env;

	return { miniflare, env };
}

// Custom matchers for Vitest
expect.extend({
	toBeValidJWT(received) {
		const isValid = typeof received === 'string' && received.split('.').length === 3;
		return {
			pass: isValid,
			message: () => `expected ${received} ${isValid ? 'not ' : ''}to be a valid JWT format`,
		};
	},
});
