import { defineConfig } from 'vitest/config';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// @ts-ignore
export default defineConfig({
	root: __dirname,

	test: {
		include: ['tests/**/*.(test|spec).(ts|tsx)'],
		environment: 'node',
		hookTimeout: 30000,

		// Coverage disabled by default, enable with --coverage
		coverage: {
			enabled: false,
			provider: 'v8',
		},

		// Reporters
		reporters: ['default', 'json', 'junit'],
		outputFile: {
			json: './test-results/results.json',
			junit: './test-results/results.xml',
		},

		// Mock cleanup
		clearMocks: true,
		restoreMocks: true,

		// Use default pool (no custom config)
	},

	// Vite resolve - match tsconfig.json
	resolve: {
		conditions: ['node'],
		alias: [
			{
				find: '@',
				replacement: path.resolve(__dirname, 'src') + '/',
			},
			{
				find: '~',
				replacement: __dirname + '/',
			},
		],
	},

	// TypeScript configuration
	typescript: {
		tsconfig: './tsconfig.json',
	},

	// Build target
	esbuild: {
		target: 'es2022',
	},

	// Miniflare configuration for tests that explicitly use miniflare environment
	miniflare: {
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
				ALLOWED_ORIGINS: 'http://localhost:8787',
				NODE_ENV: 'test',
			},
		},
		persisted: false,
	},
});
