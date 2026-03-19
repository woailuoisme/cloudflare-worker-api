/**
 * Database Layer - D1 Connection and Query Helpers
 *
 * Provides a singleton D1 database connection and typed query helpers.
 */

import type { AppEnv } from '@/contracts/api.contract';

let dbInstance: D1Database | null = null;

/**
 * Get the D1 database instance from the environment.
 * Should be called from within a Hono context or with explicit env.
 */
export function getDb(env?: AppEnv): D1Database {
	if (env) {
		return env.AUTH_DB;
	}

	// For non-Hono contexts (CLI, scripts), you may need to initialize differently
	if (!dbInstance) {
		throw new Error(
			'Database not initialized. Call initDb() first or pass env context.'
		);
	}

	return dbInstance;
}

/**
 * Initialize the global database connection.
 * Used for CLI tools and external scripts.
 */
export async function initDb(env: AppEnv): Promise<void> {
	dbInstance = env.AUTH_DB;
}

/**
 * Execute a query and return all results
 */
export async function dbAll<T>(
	stmt: PreparedStatement,
	mapper: (row: any) => T = (row) => row as T
): Promise<T[]> {
	const result = await stmt.all();
	return result.results.map(mapper);
}

/**
 * Execute a query and return first result
 */
export async function dbFirst<T>(
	stmt: PreparedStatement,
	mapper: (row: any) => T = (row) => row as T
): Promise<T | null> {
	const result = await stmt.first();
	return result ? mapper(result) : null;
}

/**
 * Execute a non-query statement (INSERT/UPDATE/DELETE)
 */
export async function dbRun(
	stmt: PreparedStatement
): Promise<{ success: boolean; changes: number }> {
	const result = await stmt.run();
	return {
		success: true,
		changes: result.changes || 0,
	};
}

/**
 * Helper: Prepare statement with automatic binding
 */
export function prepare<T>(db: D1Database, sql: string): PreparedStatement<T> {
	return db.prepare(sql) as PreparedStatement<T>;
}

/**
 * Type definitions for better type safety
 */
export interface PreparedStatement<T = any> {
	bind(...params: any[]): PreparedStatement<T>;
	run(): Promise<D1Result>;
	all(): Promise<{ results: T[] }>;
	first(): Promise<T | null>;
	raw(): Promise<any>;
}

export interface D1Result {
	success: boolean;
	changes: number;
	lastRowId: number;
	meta: any;
}
