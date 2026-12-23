/**
 * Auth Service Unit Tests
 * 
 * Tests the core authentication service: registration, login, password management,
 * OAuth, session management, and security controls.
 */

import { Test, TestingModule } from '@nestjs/testing';
import { AuthService } from '../../src/modules/auth/auth.service';
import { AuthRepository } from '../../src/modules/auth/auth.repository';
import { OtpService } from '../../src/modules/auth/otp.service';
import { TokenService } from '../../src/modules/auth/token.service';
import { RateLimiterService } from '../../src/infrastructure/redis/rate-limiter.service';
import { RedisService } from '../../src/infrastructure/redis/redis.service';
import { EMAIL_SENDER } from '../../src/modules/auth/email/email-sender';
import { APP_CONFIG } from '../../src/config/app-config.module';
import { DomainException } from '../../src/common/exceptions/domain.exception';
import { ERROR_CODES } from '@extroly/contracts';
import * as passwordHasher from '../../src/common/auth/password-hasher';

describe('AuthService', () => {
  let service: AuthService;
  let authRepository: jest.Mocked<AuthRepository>;
  let otpService: jest.Mocked<OtpService>;
  let tokenService: jest.Mocked<TokenService>;
  let rateLimiterService: jest.Mocked<RateLimiterService>;
  let redisService: jest.Mocked<RedisService>;
  let emailSender: any;
  let appConfig: any;

  const mockAccount = {
    id: 'user-123',
    email: 'test@example.com',
    displayName: 'Test User',
    role: 'MEMBER' as const,
    status: 'ACTIVE' as const,
    emailVerifiedAt: new Date(),
    onboardingCompletedAt: new Date(),
    neighborhoodId: 'neighborhood-1',
    lifetimeJoinsCount: 5,
    passwordHash: '$2b$10$mockHashedPassword',
    deletedAt: null,
  };

  const mockAuthenticatedUser = {
    id: 'user-123',
    email: 'test@example.com',
    role: 'MEMBER' as const,
    sessionFamilyId: 'family-123',
    jti: 'jti-123',
    tokenExpiresAt: new Date(Date.now() + 3600000),
  };

  beforeEach(async () => {
    // Create mocks
    authRepository = {
      findByEmail: jest.fn(),
      findById: jest.fn(),
      createUnverifiedAccount: jest.fn(),
      markEmailVerified: jest.fn(),
      updatePassword: jest.fn(),
      revokeAllSessions: jest.fn(),
      findSessionByHash: jest.fn(),
      revokeFamily: jest.fn(),
      deactivatePushToken: jest.fn(),
      listActiveSessions: jest.fn(),
      revokeOwnedSession: jest.fn(),
      isActiveNeighborhood: jest.fn(),
      transaction: jest.fn((callback) => callback(undefined)),
      findOAuthAccount: jest.fn(),
      linkOAuthAccount: jest.fn(),
      findDefaultNeighborhoodId: jest.fn(),
      createOAuthUser: jest.fn(),
      recordLegalConsent: jest.fn(),
    } as any;

    otpService = {
      issue: jest.fn(),
      verify: jest.fn(),
      discard: jest.fn().mockResolvedValue(undefined),
      resetCooldown: jest.fn(),
      startCooldown: jest.fn(),
    } as any;

    tokenService = {
      startSession: jest.fn(),
      rotate: jest.fn(),
    } as any;

    rateLimiterService = {
      consume: jest.fn(),
    } as any;

    redisService = {
      client: {
        set: jest.fn(),
        get: jest.fn(),
        del: jest.fn(),
      },
    } as any;

    emailSender = {
      sendOtp: jest.fn().mockResolvedValue(undefined),
    };

    appConfig = {
      NODE_ENV: 'test',
      GOOGLE_OAUTH_CLIENT_ID: 'mock-client-id',
      GOOGLE_OAUTH_DEV_MODE: 'false',
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: AuthRepository, useValue: authRepository },
        { provide: OtpService, useValue: otpService },
        { provide: TokenService, useValue: tokenService },
        { provide: RateLimiterService, useValue: rateLimiterService },
        { provide: RedisService, useValue: redisService },
        { provide: EMAIL_SENDER, useValue: emailSender },
        { provide: APP_CONFIG, useValue: appConfig },
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);

    // Initialize the service (sets timingDummyHash)
    await service.onModuleInit();

    // Mock password functions
    jest.spyOn(passwordHasher, 'hashPassword').mockResolvedValue('$2b$10$mockHashedPassword');
    jest.spyOn(passwordHasher, 'verifyPassword').mockResolvedValue(true);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('register', () => {
    const validRegisterInput = {
      email: 'newuser@example.com',
      password: 'SecurePass123!',
      fullName: 'New User',
      dob: '2000-01-01', // ISO date string, not Date object
      neighborhoodId: 'neighborhood-1',
      acceptedTerms: true as const,
    };

    it('should successfully register a new user aged 18+', async () => {
      authRepository.isActiveNeighborhood.mockResolvedValue(true);
      authRepository.findByEmail.mockResolvedValue(undefined);
      authRepository.createUnverifiedAccount.mockResolvedValue('new-user-id');
      otpService.issue.mockResolvedValue('123456');

      const result = await service.register(validRegisterInput);

      expect(result).toEqual({
        userId: 'new-user-id',
        emailMasked: 'ne***@example.com',
        verificationRequired: true,
        resendCooldownSec: 60,
      });
      expect(authRepository.createUnverifiedAccount).toHaveBeenCalled();
      expect(emailSender.sendOtp).toHaveBeenCalledWith(
        expect.objectContaining({
          to: validRegisterInput.email,
          purpose: 'VERIFY_EMAIL',
        }),
      );
    });

    it('should reject registration for users under 18', async () => {
      const today = new Date();
      const seventeenYearsAgo = new Date(today.getFullYear() - 17, today.getMonth(), today.getDate());
      const underageInput = {
        ...validRegisterInput,
        dob: seventeenYearsAgo.toISOString().slice(0, 10),
      };

      await expect(service.register(underageInput)).rejects.toThrow(DomainException);
      await expect(service.register(underageInput)).rejects.toMatchObject({
        code: ERROR_CODES.AGE_UNDER_18,
      });
      expect(authRepository.createUnverifiedAccount).not.toHaveBeenCalled();
    });

    it('should reject registration with existing email', async () => {
      authRepository.isActiveNeighborhood.mockResolvedValue(true);
      authRepository.findByEmail.mockResolvedValue(mockAccount as any);

      await expect(service.register(validRegisterInput)).rejects.toThrow(DomainException);
      await expect(service.register(validRegisterInput)).rejects.toMatchObject({
        code: ERROR_CODES.EMAIL_EXISTS,
      });
    });

    it('should reject registration with invalid neighborhood', async () => {
      authRepository.isActiveNeighborhood.mockResolvedValue(false);

      await expect(service.register(validRegisterInput)).rejects.toThrow(DomainException);
      await expect(service.register(validRegisterInput)).rejects.toMatchObject({
        code: ERROR_CODES.VALIDATION_ERROR,
      });
    });

    it('should rollback account creation if OTP email fails', async () => {
      authRepository.isActiveNeighborhood.mockResolvedValue(true);
      authRepository.findByEmail.mockResolvedValue(undefined);
      emailSender.sendOtp.mockRejectedValue(new Error('Email service down'));

      await expect(service.register(validRegisterInput)).rejects.toThrow(DomainException);
      expect(otpService.discard).toHaveBeenCalled();
    });
  });

  describe('verifyEmail', () => {
    it('should verify email and start session', async () => {
      const verifyInput = {
        email: 'test@example.com',
        otp: '123456',
        platform: 'IOS' as const,
        deviceName: 'iPhone',
      };

      const unverifiedAccount = {
        ...mockAccount,
        status: 'UNVERIFIED' as const,
        emailVerifiedAt: null,
      };

      authRepository.findByEmail.mockResolvedValue(unverifiedAccount as any);
      authRepository.findById.mockResolvedValue({
        ...unverifiedAccount,
        status: 'ACTIVE',
        emailVerifiedAt: new Date(),
      } as any);
      tokenService.startSession.mockResolvedValue({
        accessToken: 'mock-access-token',
        refreshToken: 'mock-refresh-token',
        expiresIn: 3600,
      });

      const result = await service.verifyEmail(verifyInput, '192.168.1');

      expect(otpService.verify).toHaveBeenCalledWith('VERIFY_EMAIL', verifyInput.email, verifyInput.otp);
      expect(authRepository.markEmailVerified).toHaveBeenCalled();
      expect(result.accessToken).toBe('mock-access-token');
    });

    it('should reject invalid OTP', async () => {
      otpService.verify.mockRejectedValue(
        new DomainException(ERROR_CODES.OTP_INVALID, 'Invalid OTP'),
      );

      await expect(
        service.verifyEmail(
          { email: 'test@example.com', otp: 'wrong', platform: 'IOS', deviceName: 'iPhone' },
          null,
        ),
      ).rejects.toThrow(DomainException);
    });

    it('should reject if account not found after OTP verification', async () => {
      authRepository.findByEmail.mockResolvedValue(undefined);

      await expect(
        service.verifyEmail(
          { email: 'test@example.com', otp: '123456', platform: 'IOS', deviceName: 'iPhone' },
          null,
        ),
      ).rejects.toMatchObject({
        code: ERROR_CODES.OTP_EXPIRED,
      });
    });
  });

  describe('login', () => {
    const loginInput = {
      email: 'test@example.com',
      password: 'correctPassword',
      platform: 'IOS' as const,
      deviceName: 'iPhone',
    };

    it('should successfully login with correct credentials', async () => {
      rateLimiterService.consume.mockResolvedValue({ allowed: true, remaining: 4, retryAfterMs: 0 });
      authRepository.findByEmail.mockResolvedValue(mockAccount as any);
      authRepository.findById.mockResolvedValue(mockAccount as any);
      tokenService.startSession.mockResolvedValue({
        accessToken: 'mock-access-token',
        refreshToken: 'mock-refresh-token',
        expiresIn: 3600,
      });

      const result = await service.login(loginInput, '192.168.1.1', '192.168.1');

      expect(result.accessToken).toBe('mock-access-token');
      expect(result.user.id).toBe(mockAccount.id);
    });

    it('should reject login with incorrect password', async () => {
      rateLimiterService.consume.mockResolvedValue({ allowed: true, remaining: 4, retryAfterMs: 0 });
      authRepository.findByEmail.mockResolvedValue(mockAccount as any);
      jest.spyOn(passwordHasher, 'verifyPassword').mockResolvedValue(false);

      await expect(service.login(loginInput, '192.168.1.1', '192.168.1')).rejects.toMatchObject({
        code: ERROR_CODES.INVALID_CREDENTIALS,
      });
    });

    it('should reject login for non-existent email', async () => {
      rateLimiterService.consume.mockResolvedValue({ allowed: true, remaining: 4, retryAfterMs: 0 });
      authRepository.findByEmail.mockResolvedValue(undefined);

      await expect(service.login(loginInput, '192.168.1.1', '192.168.1')).rejects.toMatchObject({
        code: ERROR_CODES.INVALID_CREDENTIALS,
      });
    });

    it('should enforce rate limiting on login attempts', async () => {
      rateLimiterService.consume.mockResolvedValue({
        allowed: false,
        remaining: 0,
        retryAfterMs: 60000,
      });

      await expect(service.login(loginInput, '192.168.1.1', '192.168.1')).rejects.toMatchObject({
        code: ERROR_CODES.RATE_LIMITED,
      });
    });

    it('should reject login for unverified accounts', async () => {
      rateLimiterService.consume.mockResolvedValue({ allowed: true, remaining: 4, retryAfterMs: 0 });
      authRepository.findByEmail.mockResolvedValue({
        ...mockAccount,
        status: 'UNVERIFIED',
        emailVerifiedAt: null,
      } as any);

      await expect(service.login(loginInput, '192.168.1.1', '192.168.1')).rejects.toThrow(
        DomainException,
      );
    });

    it('should reject login for suspended accounts', async () => {
      rateLimiterService.consume.mockResolvedValue({ allowed: true, remaining: 4, retryAfterMs: 0 });
      authRepository.findByEmail.mockResolvedValue({
        ...mockAccount,
        status: 'SUSPENDED',
      } as any);

      await expect(service.login(loginInput, '192.168.1.1', '192.168.1')).rejects.toThrow(
        DomainException,
      );
    });
  });

  describe('forgotPassword', () => {
    it('should send reset code for valid email', async () => {
      otpService.issue.mockResolvedValue('123456');
      authRepository.findByEmail.mockResolvedValue(mockAccount as any);

      const result = await service.forgotPassword({ email: 'test@example.com' });

      expect(result.message).toContain('sent a reset code');
      expect(otpService.startCooldown).toHaveBeenCalledWith('RESET_PASSWORD', 'test@example.com');
      expect(emailSender.sendOtp).toHaveBeenCalled();
    });

    it('should respond same way for non-existent email (no email enumeration)', async () => {
      authRepository.findByEmail.mockResolvedValue(undefined);

      const result = await service.forgotPassword({ email: 'nonexistent@example.com' });

      expect(result.message).toContain('sent a reset code');
      // Should NOT send email, but response should be identical
      expect(emailSender.sendOtp).not.toHaveBeenCalled();
    });
  });

  describe('resetPassword', () => {
    it('should reset password with valid OTP', async () => {
      authRepository.findByEmail.mockResolvedValue(mockAccount as any);

      const result = await service.resetPassword({
        email: 'test@example.com',
        otp: '123456',
        newPassword: 'NewSecurePass123!',
      });

      expect(result.passwordUpdated).toBe(true);
      expect(otpService.verify).toHaveBeenCalledWith('RESET_PASSWORD', 'test@example.com', '123456');
      expect(authRepository.updatePassword).toHaveBeenCalled();
      expect(authRepository.revokeAllSessions).toHaveBeenCalled();
    });

    it('should reject password reset with invalid OTP', async () => {
      otpService.verify.mockRejectedValue(
        new DomainException(ERROR_CODES.OTP_INVALID, 'Invalid OTP'),
      );

      await expect(
        service.resetPassword({
          email: 'test@example.com',
          otp: 'wrong',
          newPassword: 'NewPass123!',
        }),
      ).rejects.toThrow(DomainException);
    });

    it('should revoke all sessions after password reset', async () => {
      authRepository.findByEmail.mockResolvedValue(mockAccount as any);

      await service.resetPassword({
        email: 'test@example.com',
        otp: '123456',
        newPassword: 'NewSecurePass123!',
      });

      expect(authRepository.revokeAllSessions).toHaveBeenCalledWith(
        mockAccount.id,
        'PASSWORD_RESET',
        undefined,
      );
    });
  });

  describe('changePassword', () => {
    it('should change password with correct current password', async () => {
      authRepository.findById.mockResolvedValue(mockAccount as any);

      const result = await service.changePassword(mockAuthenticatedUser, {
        currentPassword: 'oldPassword',
        newPassword: 'NewSecurePass123!',
      });

      expect(result.updated).toBe(true);
      expect(authRepository.updatePassword).toHaveBeenCalled();
      expect(authRepository.revokeAllSessions).toHaveBeenCalledWith(
        mockAccount.id,
        'PASSWORD_RESET',
        undefined,
        mockAuthenticatedUser.sessionFamilyId,
      );
    });

    it('should reject change with incorrect current password', async () => {
      authRepository.findById.mockResolvedValue(mockAccount as any);
      jest.spyOn(passwordHasher, 'verifyPassword').mockResolvedValue(false);

      await expect(
        service.changePassword(mockAuthenticatedUser, {
          currentPassword: 'wrongPassword',
          newPassword: 'NewSecurePass123!',
        }),
      ).rejects.toMatchObject({
        code: ERROR_CODES.WRONG_PASSWORD,
      });
    });

    it('should keep current session active while revoking others', async () => {
      authRepository.findById.mockResolvedValue(mockAccount as any);

      await service.changePassword(mockAuthenticatedUser, {
        currentPassword: 'oldPassword',
        newPassword: 'NewSecurePass123!',
      });

      // Should revoke all sessions EXCEPT the current one
      expect(authRepository.revokeAllSessions).toHaveBeenCalledWith(
        mockAccount.id,
        'PASSWORD_RESET',
        undefined,
        mockAuthenticatedUser.sessionFamilyId, // Current session excluded
      );
    });
  });

  describe('logout', () => {
    it('should revoke session and denylist access token', async () => {
      authRepository.findSessionByHash.mockResolvedValue({
        userId: 'user-123',
        tokenFamilyId: 'family-123',
      } as any);

      const result = await service.logout(mockAuthenticatedUser, {
        refreshToken: 'mock-refresh-token',
      });

      expect(result.loggedOut).toBe(true);
      expect(authRepository.revokeFamily).toHaveBeenCalled();
      expect(redisService.client.set).toHaveBeenCalledWith(
        expect.stringContaining('revoked:jti:'),
        '1',
        'EX',
        expect.any(Number),
      );
    });

    it('should deactivate push token if provided', async () => {
      authRepository.findSessionByHash.mockResolvedValue({
        userId: 'user-123',
        tokenFamilyId: 'family-123',
      } as any);

      await service.logout(mockAuthenticatedUser, {
        refreshToken: 'mock-refresh-token',
        pushToken: 'expo-push-token-123',
      });

      expect(authRepository.deactivatePushToken).toHaveBeenCalledWith(
        'user-123',
        'expo-push-token-123',
      );
    });
  });

  describe('oauthGoogle', () => {
    it('should allow OAuth login in dev mode without real token', async () => {
      appConfig.NODE_ENV = 'development';
      appConfig.GOOGLE_OAUTH_DEV_MODE = 'true';

      const newOAuthUser = { ...mockAccount, id: 'new-oauth-user-id' };

      authRepository.findOAuthAccount.mockResolvedValue(undefined);
      authRepository.findByEmail.mockResolvedValue(undefined);
      authRepository.findDefaultNeighborhoodId.mockResolvedValue('default-neighborhood');
      authRepository.createOAuthUser.mockResolvedValue('new-oauth-user-id');
      authRepository.findById.mockResolvedValue(newOAuthUser as any);
      tokenService.startSession.mockResolvedValue({
        accessToken: 'mock-access-token',
        refreshToken: 'mock-refresh-token',
        expiresIn: 3600,
      });

      const result = await service.oauthGoogle(
        {
          email: 'oauth@example.com',
          fullName: 'OAuth User',
          dob: '1990-01-01',
          acceptedTerms: true,
          safetyGuidelinesAccepted: true,
          platform: 'IOS',
        },
        null,
      );

      expect(result.accessToken).toBe('mock-access-token');
      expect(authRepository.createOAuthUser).toHaveBeenCalled();
    });

    it('should link OAuth account to existing email', async () => {
      appConfig.NODE_ENV = 'development';
      appConfig.GOOGLE_OAUTH_DEV_MODE = 'true';

      authRepository.findOAuthAccount.mockResolvedValue(undefined);
      authRepository.findByEmail.mockResolvedValue(mockAccount as any);
      authRepository.findById.mockResolvedValue(mockAccount as any);
      tokenService.startSession.mockResolvedValue({
        accessToken: 'mock-access-token',
        refreshToken: 'mock-refresh-token',
        expiresIn: 3600,
      });

      const result = await service.oauthGoogle(
        {
          email: mockAccount.email,
          fullName: 'OAuth User',
          platform: 'IOS',
        },
        null,
      );

      expect(result.user.id).toBe(mockAccount.id);
      expect(authRepository.linkOAuthAccount).toHaveBeenCalled();
    });

    it('should reuse existing OAuth account', async () => {
      appConfig.NODE_ENV = 'development';
      appConfig.GOOGLE_OAUTH_DEV_MODE = 'true';

      authRepository.findOAuthAccount.mockResolvedValue({
        userId: mockAccount.id,
      } as any);
      authRepository.findById.mockResolvedValue(mockAccount as any);
      tokenService.startSession.mockResolvedValue({
        accessToken: 'mock-access-token',
        refreshToken: 'mock-refresh-token',
        expiresIn: 3600,
      });

      const result = await service.oauthGoogle(
        {
          email: 'oauth@example.com',
          fullName: 'OAuth User',
          platform: 'IOS',
        },
        null,
      );

      expect(result.user.id).toBe(mockAccount.id);
      expect(authRepository.createOAuthUser).not.toHaveBeenCalled();
    });
  });

  describe('me', () => {
    it('should return current user info', async () => {
      authRepository.findById.mockResolvedValue(mockAccount as any);

      const result = await service.me(mockAuthenticatedUser);

      expect(result.id).toBe(mockAccount.id);
      expect(result.email).toBe(mockAccount.email);
      expect(result.emailVerified).toBe(true);
    });

    it('should throw if user not found (deleted account)', async () => {
      authRepository.findById.mockResolvedValue(undefined);

      await expect(service.me(mockAuthenticatedUser)).rejects.toMatchObject({
        code: ERROR_CODES.TOKEN_INVALID,
      });
    });
  });

  describe('listSessions', () => {
    it('should return list of active sessions with current session marked', async () => {
      authRepository.listActiveSessions.mockResolvedValue([
        {
          id: 'session-1',
          tokenFamilyId: 'family-123',
          platform: 'WEB_ADMIN',
          deviceName: 'Chrome',
          lastActiveAt: new Date(),
          createdAt: new Date(),
          expiresAt: new Date(Date.now() + 3600000),
        },
        {
          id: 'session-2',
          tokenFamilyId: 'family-456',
          platform: 'IOS',
          deviceName: 'iPhone',
          lastActiveAt: new Date(),
          createdAt: new Date(),
          expiresAt: new Date(Date.now() + 3600000),
        },
      ] as any);

      const result = await service.listSessions(mockAuthenticatedUser);

      expect(result).toHaveLength(2);
      expect(result[0]!.isCurrent).toBe(true); // family-123 matches user's session
      expect(result[1]!.isCurrent).toBe(false);
    });
  });

  describe('revokeSessionById', () => {
    it('should revoke a specific session', async () => {
      authRepository.revokeOwnedSession.mockResolvedValue(true);

      const result = await service.revokeSessionById(mockAuthenticatedUser, 'session-to-revoke');

      expect(result.revoked).toBe(true);
      expect(authRepository.revokeOwnedSession).toHaveBeenCalledWith(
        mockAuthenticatedUser.id,
        'session-to-revoke',
      );
    });

    it('should throw if session not found or not owned', async () => {
      authRepository.revokeOwnedSession.mockResolvedValue(false);

      await expect(
        service.revokeSessionById(mockAuthenticatedUser, 'nonexistent-session'),
      ).rejects.toMatchObject({
        code: ERROR_CODES.NOT_FOUND,
      });
    });
  });

  describe('refresh', () => {
    it('should rotate tokens', async () => {
      tokenService.rotate.mockResolvedValue({
        accessToken: 'new-access-token',
        refreshToken: 'new-refresh-token',
        expiresIn: 3600,
      });

      const result = await service.refresh('old-refresh-token', '192.168.1');

      expect(result.accessToken).toBe('new-access-token');
      expect(tokenService.rotate).toHaveBeenCalledWith('old-refresh-token', '192.168.1');
    });
  });

  describe('resendOtp', () => {
    it('should send OTP to verified account', async () => {
      authRepository.findByEmail.mockResolvedValue(mockAccount as any);
      otpService.issue.mockResolvedValue('123456');

      const result = await service.resendOtp({
        email: 'test@example.com',
        purpose: 'RESET_PASSWORD',
      });

      expect(result.sent).toBe(true);
      expect(emailSender.sendOtp).toHaveBeenCalled();
    });

    it('should not send OTP to deleted account but return success', async () => {
      authRepository.findByEmail.mockResolvedValue({
        ...mockAccount,
        deletedAt: new Date(),
      } as any);

      const result = await service.resendOtp({
        email: 'test@example.com',
        purpose: 'RESET_PASSWORD',
      });

      expect(result.sent).toBe(true);
      expect(emailSender.sendOtp).not.toHaveBeenCalled(); // No email sent
    });

    it('should not send OTP to non-existent email but return success (no enumeration)', async () => {
      authRepository.findByEmail.mockResolvedValue(undefined);

      const result = await service.resendOtp({
        email: 'nonexistent@example.com',
        purpose: 'RESET_PASSWORD',
      });

      expect(result.sent).toBe(true);
      expect(emailSender.sendOtp).not.toHaveBeenCalled();
    });
  });
});
