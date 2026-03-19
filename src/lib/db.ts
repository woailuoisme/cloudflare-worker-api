/**
 * Database Layer - D1 Connection and Query Helpers
 *
 * Provides D1 database access from the environment.
 */

import type { AppBindings } from '@/contracts/api.contract';

/**
 * Get the D1 database instance from the environment.
 * Should be called from within a Hono context or with explicit env.
 */
export function getDb(env: AppBindings): D1Database {
	return env.AUTH_DB;
}
