/**
 * @vitest
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { sendEmail, sendOTPEmail } from '@/lib/email';

// Mock resend module
vi.mock('resend', () => {
	return {
		Resend: vi.fn().mockImplementation(() => ({
			emails: {
				send: vi.fn(),
			},
		})),
	};
});

describe('Email Service', () => {
	beforeEach(() => {
		vi.clearAllMocks();
		// biome-ignore lint/complexity/useLiteralKeys: process.env uses index signature
		process.env['RESEND_API_KEY'] = 'test-api-key';
		// biome-ignore lint/complexity/useLiteralKeys: process.env uses index signature
		process.env['RESEND_FROM_EMAIL'] = 'test@example.com';
	});

	describe('sendEmail', () => {
		it('should send email via Resend', async () => {
			const Resend = await import('resend').then((m) => m.Resend);
			const mockSend = Resend.prototype.emails.send as any;
			mockSend.mockResolvedValue({ data: { id: 'msg_123' } });

			const result = await sendEmail({
				to: 'user@example.com',
				subject: 'Test',
				html: '<p>Hello</p>',
			});

			expect(result.success).toBe(true);
			expect(result.messageId).toBe('msg_123');
		});

		it('should throw if RESEND_API_KEY is missing', async () => {
			// biome-ignore lint/complexity/useLiteralKeys: process.env uses index signature
			process.env['RESEND_API_KEY'] = undefined;
			await expect(
				sendEmail({
					to: 'user@example.com',
					subject: 'Test',
					html: '<p>Hello</p>',
				})
			).rejects.toThrow('RESEND_API_KEY is not set');
		});
	});

	describe('sendOTPEmail', () => {
		it('should send email_verify OTP with correct subject', async () => {
			const Resend = await import('resend').then((m) => m.Resend);
			const mockSend = Resend.prototype.emails.send as any;
			mockSend.mockResolvedValue({ data: { id: 'msg_456' } });

			const result = await sendOTPEmail(
				'user@example.com',
				'123456',
				'email_verify'
			);

			expect(result.success).toBe(true);
			expect(mockSend).toHaveBeenCalledWith(
				expect.objectContaining({
					subject: 'Verify Your Email - OTP',
					to: 'user@example.com',
					html: expect.stringContaining('123456'),
				})
			);
		});

		it('should send password_reset OTP with correct subject', async () => {
			const Resend = await import('resend').then((m) => m.Resend);
			const mockSend = Resend.prototype.emails.send as any;
			mockSend.mockResolvedValue({ data: { id: 'msg_789' } });

			await sendOTPEmail('user@example.com', '654321', 'password_reset');

			expect(mockSend).toHaveBeenCalledWith(
				expect.objectContaining({
					subject: 'Password Reset OTP',
				})
			);
		});
	});
});
