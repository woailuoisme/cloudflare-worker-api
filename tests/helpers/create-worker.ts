/**
 * Test Client - Simulates HTTP requests to the Worker
 *
 * Provides a supertest-like interface for making HTTP requests
 * to the Miniflare instance during testing.
 */

import type { RequestInfo, RequestInit, Response } from 'node-fetch';
import { Miniflare } from 'miniflare';

/**
 * Test client for making HTTP requests to the Worker
 */
export class WorkerTestClient {
	private miniflare: Miniflare;
	private readonly baseUrl: string;

	constructor(miniflare: Miniflare, baseUrl = 'http://localhost') {
		this.miniflare = miniflare;
		this.baseUrl = baseUrl;
	}

	/**
	 * Make a GET request
	 */
	async get(path: string, init?: RequestInit): Promise<Response> {
		return this.request(path, { ...init, method: 'GET' });
	}

	/**
	 * Make a POST request
	 */
	async post(path: string, body?: any, init?: RequestInit): Promise<Response> {
		const headers = { 'Content-Type': 'application/json', ...init?.headers };
		return this.request(path, {
			...init,
			method: 'POST',
			headers,
			body: body ? JSON.stringify(body) : undefined,
		});
	}

	/**
	 * Make a PUT request
	 */
	async put(path: string, body?: any, init?: RequestInit): Promise<Response> {
		const headers = { 'Content-Type': 'application/json', ...init?.headers };
		return this.request(path, {
			...init,
			method: 'PUT',
			headers,
			body: body ? JSON.stringify(body) : undefined,
		});
	}

	/**
	 * Make a DELETE request
	 */
	async delete(path: string, init?: RequestInit): Promise<Response> {
		return this.request(path, { ...init, method: 'DELETE' });
	}

	/**
	 * Make a PATCH request
	 */
	async patch(path: string, body?: any, init?: RequestInit): Promise<Response> {
		const headers = { 'Content-Type': 'application/json', ...init?.headers };
		return this.request(path, {
			...init,
			method: 'PATCH',
			headers,
			body: body ? JSON.stringify(body) : undefined,
		});
	}

	/**
	 * Make a generic request to the Worker
	 */
	async request(path: string, init: RequestInit = {}): Promise<Response> {
		const url = this.baseUrl + path;

		// Use Miniflare's dispatchFetch to send request to the Worker
		const request = new Request(url, {
			...init,
			headers: {
				'Content-Type': 'application/json',
				...init.headers,
			},
		});

		return this.miniflare.dispatchFetch(request);
	}

	/**
	 * Get JSON response and parse it
	 */
	async json<T = any>(response: Response): Promise<T> {
		const text = await response.text();
		if (!text) {
			return undefined as any;
		}
		return JSON.parse(text) as T;
	}

	/**
	 * Dispose the underlying Miniflare instance
	 */
	async dispose(): Promise<void> {
		await this.miniflare.dispose();
	}
}

/**
 * Create a test client with a fresh Miniflare instance
 */
export async function createWorker(overrides?: Record<string, any>): Promise<WorkerTestClient> {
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

	return new WorkerTestClient(miniflare);
}

/**
 * Get raw Miniflare instance from client
 */
export function getMiniflare(client: WorkerTestClient): Miniflare {
	return client['miniflare'] as Miniflare;
}

