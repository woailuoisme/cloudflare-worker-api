/**
 * Cron Triggers
 *
 * Scheduled tasks executed by Cloudflare Workers Cron Triggers.
 * Configured in wrangler.toml: [triggers.crons]
 */

import { getDb } from '@/lib/db';
import { log } from '@/lib/logger';

/**
 * Daily cleanup task (runs at midnight UTC)
 *
 * Deletes expired/old data:
 * - Refresh tokens that are expired or revoked (>30 days)
 * - OTP codes that are expired or already used
 */
export async function dailyCleanup(): Promise<void> {
	const db = getDb();
	const startTime = Date.now();
	let tokensDeleted = 0;
	let otpDeleted = 0;

	try {
		// Clean up expired and revoked refresh tokens
		// Keep revoked tokens for 30 days for audit, then delete
		const thirtyDaysAgo = new Date(
			Date.now() - 30 * 24 * 60 * 60 * 1000
		).toISOString();

		const tokenResult = await db.exec(
			`DELETE FROM refresh_tokens
       WHERE expires_at < datetime('now')
          OR (revoked_at IS NOT NULL AND created_at < ?)`,
			thirtyDaysAgo
		);

		tokensDeleted = tokenResult.changes || 0;

		// Clean up OTP codes that are expired or used
		const otpResult = await db.exec(
			`DELETE FROM otp_codes
       WHERE expires_at < datetime('now')
          OR used_at IS NOT NULL`
		);

		otpDeleted = otpResult.changes || 0;

		const duration = Date.now() - startTime;

		log('info', 'dailyCleanup completed', {
			trigger: 'cron',
			function: 'dailyCleanup',
			tokens_deleted: tokensDeleted,
			otp_deleted: otpDeleted,
			duration_ms: duration,
		});
	} catch (error) {
		log('error', 'dailyCleanup failed', {
			trigger: 'cron',
			function: 'dailyCleanup',
			error: String(error),
		});
		throw error;
	}
}

/**
 * Process email queue task (runs every 5 minutes)
 *
 * Processes pending emails from a queue and sends them via Resend.
 * Currently a placeholder - implement when email queue system is added.
 */
export async function processEmailQueue(): Promise<void> {
	const startTime = Date.now();

	try {
		// TODO: Implement email queue processing
		// 1. Query pending emails from queue (if we had a queue table)
		// 2. Send via Resend API
		// 3. Handle retries for failed sends
		// 4. Update queue status

		const duration = Date.now() - startTime;

		log('info', 'processEmailQueue executed (no queue implemented yet)', {
			trigger: 'cron',
			function: 'processEmailQueue',
			duration_ms: duration,
		});
	} catch (error) {
		log('error', 'processEmailQueue failed', {
			trigger: 'cron',
			function: 'processEmailQueue',
			error: String(error),
		});
		throw error;
	}
}
