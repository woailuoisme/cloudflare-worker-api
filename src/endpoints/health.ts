/**
 * Health Check Endpoint
 *
 * GET /health
 *
 * Returns service health status, uptime, version.
 * Used by load balancers and monitoring systems.
 */

import type { Context } from 'hono';
import { success } from '@/lib/response';

interface HealthData {
	status: 'ok' | 'error';
	timestamp: string;
	uptime: number;
	version?: string;
}

// Start time for uptime calculation (set at module load)
const startTime = Date.now();

export async function healthHandler(c: Context): Promise<Response> {
	const uptime = Math.floor((Date.now() - startTime) / 1000);

	const data: HealthData = {
		status: 'ok',
		timestamp: new Date().toISOString(),
		uptime,
		version: '1.0.0', // Should come from package.json ideally
	};

	c.res.status = 200;
	return c.json(success(data, 200, 'OK'));
}
