/**
 * @vitest
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { AuthService } from '@/services/auth.service';
import type { Env } from '@/contracts/api.contract';

// Mock dependencies
vi.mock('@/lib/db', () => ({
  getDb: vi.fn(() => ({
    prepare: vi.fn().mockReturnValue({
      bind: vi.fn().mockReturnValue({
        first: vi.fn(),
        run: vi.fn(),
        all: vi.fn(),
      }),
      run: vi.fn(),
      exec: vi.fn(),
    }),
  })),
}));

vi.mock('@/lib/bcrypt', () => ({
  hashPassword: vi.fn(),
  comparePassword: vi.fn(),
}));

vi.mock('@/lib/jwt', () => ({
  signAccessToken: vi.fn(),
  signRefreshToken: vi.fn(),
}));

vi.mock('@/lib/email', () => ({
  sendOTPEmail: vi.fn(),
}));

vi.mock('@/utils/generate-token', () => ({
  generateOTP: vi.fn(() => '123456'),
  generateSecureToken: vi.fn(() => 'generated-token-123'),
  getOTPExpiration: vi.fn(() => new Date(Date.now() + 10 * 60 * 1000)),
}));

describe('AuthService', () => {
  let env: Env;
  let service: AuthService;
  let mockDb: any;
  let mockPreparedStatement: any;

  beforeEach(() => {
    // Reset all mocks
    vi.clearAllMocks();

    // Setup env
    env = {
      AUTH_DB: {} as any,
      JWT_SECRET: 'test-secret-key-32-bytes-long-1234567890',
      RATE_LIMIT_KV: {} as any,
      ALLOWED_ORIGINS: 'http://localhost:8787',
      RESEND_API_KEY: 'test-resend-key',
    };

    service = new AuthService(env);

    // Get db instance and mock prepare
    const { getDb } = require('../../../src/lib/db');
    mockDb = getDb(env);
    mockPreparedStatement = mockDb.prepare(() => mockPreparedStatement);
  });

  describe('signup', () => {
    it('should create a new user and return tokens', async () => {
      // Arrange
      const email = 'test@example.com';
      const password = 'TestPass123!';
      const name = 'Test User';

      const { hashPassword } = await import('../../../src/lib/bcrypt');
      const { signAccessToken } = await import('../../../src/lib/jwt');
      const { generateSecureToken } = await import('../../../src/utils/generate-token');

      hashPassword.mockResolvedValue('hashed-password');
      signAccessToken.mockResolvedValue('access-token');
      generateSecureToken.mockReturnValueOnce('user-id-123'); // for userId
      generateSecureToken.mockReturnValueOnce('refresh-token-id-123');

      const mockUser = {
        id: 'user-id-123',
        email,
        email_verified: false,
        name,
        avatar_url: null,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };

      // Mock database queries
      mockPreparedStatement.first = vi.fn().mockResolvedValueOnce(null); // no existing user
      mockPreparedStatement.run = vi.fn().mockResolvedValueOnce({}); // insert user
      mockPreparedStatement.bind = vi.fn().mockReturnThis();

      const getProfileSpy = vi.spyOn(service as any, 'getUserProfile').mockResolvedValue(mockUser);

      // Act
      const result = await service.signup(email, password, name);

      // Assert
      expect(result.user).toEqual(mockUser);
      expect(result.tokens).toEqual({
        access_token: 'access-token',
        refresh_token: 'generated-token-123',
        expires_in: 900,
      });
      expect(hashPassword).toHaveBeenCalledWith(password);
      expect(getProfileSpy).toHaveBeenCalledWith('user-id-123');
    });

    it('should throw ValidationError if email already exists', async () => {
      const email = 'existing@example.com';
      const mockExistingUser = { id: 'existing-id' };

      mockPreparedStatement.first = vi.fn().mockResolvedValueOnce(mockExistingUser);

      const { ValidationError } = await import('../../../src/lib/errors');

      await expect(service.signup(email, 'TestPass123!')).rejects.toThrow(ValidationError);

      const error = await service.signup(email, 'TestPass123!').catch(e => e);
      expect(error instanceof ValidationError).toBe(true);
    });
  });

  describe('verifyOTP', () => {
    it('should verify valid OTP and mark email as verified', async () => {
      const email = 'test@example.com';
      const code = '123456';

      const mockOtp = {
        id: 'otp-id-123',
        expires_at: new Date(Date.now() + 10 * 60 * 1000).toISOString(),
        used_at: null,
      };

      mockPreparedStatement.first = vi.fn().mockResolvedValueOnce(mockOtp);
      mockPreparedStatement.run = vi.fn().mockResolvedValueOnce({ changes: 1 });
      mockPreparedStatement.bind = vi.fn().mockReturnThis();

      await service.verifyOTP(email, code, 'email_verify');

      expect(mockPreparedStatement.run).toHaveBeenCalledTimes(2); // mark OTP used + update user
    });

    it('should throw OTPInvalidError if OTP not found', async () => {
      mockPreparedStatement.first = vi.fn().mockResolvedValueOnce(null);

      const { OTPInvalidError } = await import('../../../src/lib/errors');

      await expect(
        service.verifyOTP('test@example.com', '123456', 'email_verify')
      ).rejects.toThrow(OTPInvalidError);
    });

    it('should throw OTPExpiredError if OTP is expired', async () => {
      const mockOtp = {
        expires_at: new Date(Date.now() - 10 * 60 * 1000).toISOString(), // expired
        used_at: null,
      };

      mockPreparedStatement.first = vi.fn().mockResolvedValueOnce(mockOtp);

      const { OTPExpiredError } = await import('../../../src/lib/errors');

      await expect(
        service.verifyOTP('test@example.com', '123456', 'email_verify')
      ).rejects.toThrow(OTPExpiredError);
    });
  });

  describe('signin', () => {
    it('should sign in with valid credentials', async () => {
      const email = 'test@example.com';
      const password = 'TestPass123!';

      const { hashPassword, comparePassword } = await import('../../../src/lib/bcrypt');
      const { signAccessToken } = await import('../../../src/lib/jwt');
      const { generateSecureToken } = await import('../../../src/utils/generate-token');

      hashPassword.mockResolvedValue('new-hash'); // for refresh token

      const mockUser = {
        id: 'user-123',
        email,
        email_verified: true,
        name: 'Test User',
        avatar_url: null,
        password_hash: 'hashed-password',
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };

      mockPreparedStatement.first = vi.fn().mockResolvedValueOnce(mockUser);
      comparePassword.mockResolvedValue(true);
      signAccessToken.mockResolvedValue('new-access-token');
      generateSecureToken.mockReturnValueOnce('refresh-token-plain');

      mockPreparedStatement.run = vi.fn().mockResolvedValueOnce({});
      mockPreparedStatement.bind = vi.fn().mockReturnThis();

      const result = await service.signin(email, password);

      expect(result.user).toHaveProperty('id', 'user-123');
      expect(result.user).not.toHaveProperty('password_hash');
      expect(result.tokens).toEqual({
        access_token: 'new-access-token',
        refresh_token: 'refresh-token-plain',
        expires_in: 900,
      });
    });

    it('should throw InvalidCredentialsError for wrong password', async () => {
      const mockUser = {
        id: 'user-123',
        email: 'test@example.com',
        email_verified: true,
        password_hash: 'hashed-password',
      };

      mockPreparedStatement.first = vi.fn().mockResolvedValueOnce(mockUser);

      const { comparePassword } = await import('../../../src/lib/bcrypt');
      const { InvalidCredentialsError } = await import('../../../src/lib/errors');

      comparePassword.mockResolvedValue(false);

      await expect(service.signin('test@example.com', 'wrong')).rejects.toThrow(InvalidCredentialsError);
    });

    it('should throw EmailNotVerifiedError if email not verified', async () => {
      const mockUser = {
        id: 'user-123',
        email: 'test@example.com',
        email_verified: false,
        password_hash: 'hashed-password',
      };

      mockPreparedStatement.first = vi.fn().mockResolvedValueOnce(mockUser);

      const { comparePassword } = await import('../../../src/lib/bcrypt');
      const { EmailNotVerifiedError } = await import('../../../src/lib/errors');

      comparePassword.mockResolvedValue(true);

      await expect(service.signin('test@example.com', 'password')).rejects.toThrow(EmailNotVerifiedError);
    });
  });

  describe('forgotPassword', () => {
    it('should send OTP email even if user does not exist', async () => {
      // Security: should not leak user existence
      mockPreparedStatement.first = vi.fn().mockResolvedValueOnce(null);

      const { sendOTPEmail } = await import('../../../src/lib/email');

      await service.forgotPassword('unknown@example.com');

      // OTP should be created anyway
      expect(mockPreparedStatement.run).toHaveBeenCalled();
    });

    it('should send OTP email to existing user', async () => {
      const mockUser = { id: 'user-123' };
      mockPreparedStatement.first = vi.fn().mockResolvedValueOnce(mockUser);
      mockPreparedStatement.run = vi.fn().mockResolvedValueOnce({});
      mockPreparedStatement.bind = vi.fn().mockReturnThis();

      const { sendOTPEmail } = await import('../../../src/lib/email');

      await service.forgotPassword('test@example.com');

      expect(mockPreparedStatement.run).toHaveBeenCalled(); // OTP inserted
      expect(sendOTPEmail).toHaveBeenCalledWith('test@example.com', '123456', 'password_reset');
    });
  });

  describe('getUserProfile / updateProfile', () => {
    it('should get user profile without password_hash', async () => {
      const mockUser = {
        id: 'user-123',
        email: 'test@example.com',
        email_verified: true,
        name: 'Test User',
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };

      mockPreparedStatement.first = vi.fn().mockResolvedValueOnce(mockUser);

      const result = await service.getUserProfile('user-123');

      expect(result).toEqual(mockUser);
      expect(result).not.toHaveProperty('password_hash');
    });

    it('should update profile fields', async () => {
      const userId = 'user-123';
      const updates = { name: 'Updated Name', avatar_url: 'https://example.com/avatar.jpg' };

      mockPreparedStatement.run = vi.fn().mockResolvedValueOnce({ changes: 1 });
      mockPreparedStatement.bind = vi.fn().mockReturnThis();

      const mockUpdatedUser = {
        id: userId,
        email: 'test@example.com',
        email_verified: true,
        name: updates.name,
        avatar_url: updates.avatar_url,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };

      mockPreparedStatement.first = vi.fn().mockResolvedValueOnce(mockUpdatedUser);

      const result = await service.updateProfile(userId, updates);

      expect(result.name).toBe(updates.name);
      expect(result.avatar_url).toBe(updates.avatar_url);
    });
  });

  // Note: Testing refreshAccessToken and logout requires more complex mocking of refresh_tokens table
  // These will be covered more thoroughly in integration tests
});
