import { Module } from '@nestjs/common';
import { APP_CONFIG } from '../../config/app-config.module';
import type { AppConfig } from '../../config/env.config';
import { AuthController } from './auth.controller';
import { AuthRepository } from './auth.repository';
import { AuthService } from './auth.service';
import { createEmailSender, EMAIL_SENDER } from './email/email-sender';
import { OtpService } from './otp.service';
import { TokenService } from './token.service';

/** Registration, 18+ gate, email OTP, login, refresh rotation, password reset (TRD §6.2 #1). */
@Module({
  controllers: [AuthController],
  providers: [
    AuthRepository,
    AuthService,
    OtpService,
    TokenService,
    {
      provide: EMAIL_SENDER,
      inject: [APP_CONFIG],
      useFactory: (config: AppConfig) => createEmailSender(config),
    },
  ],
  exports: [TokenService, EMAIL_SENDER],
})
export class AuthModule {}
