import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { OrganizationModule } from './organization/organization.module';
import { ConfigModule, ConfigService } from '@nestjs/config';
import databaseConfig from './config/database.config';
import appConfig from './config/app.config';
import paymentGatewayConfig from './config/payment-gateway.config';
import smtpConfig from './config/smtp.config';
import disputeConfig from './config/dispute.config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { UserModule } from './user/user.module';
import { AuthModule } from './auth/auth.module';
import { JwtAuthGuard } from './auth/guards/jwt-auth.guard';
import { APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { GatewayRoutingProvider } from './wallet/providers/gateway-routing.provider';
import { WalletModule } from './wallet/wallet.module';
import { ProfileSharedModule } from './profile-shared/profile-shared.module';
import { LearnerProfileModule } from './learner-profile/learner-profile.module';
import { EmployerProfileModule } from './employer-profile/employer-profile.module';
import { TutorProfileModule } from './tutor-profile/tutor-profile.module';
import { TutorAvailabilityModule } from './tutor-availability/tutor-availability.module';
import { ResponseInterceptor } from './common/interceptors/response.interceptor';
import { LearningMarketplaceModule } from './learning-marketplace/learning-marketplace.module';
import { CommunicationModule } from './communication/communication.module';
import { AdminModule } from './admin/admin.module';
import { VerificationModule } from './verification/verification.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      load: [
        databaseConfig,
        appConfig,
        paymentGatewayConfig,
        smtpConfig,
        disputeConfig,
      ],
      envFilePath: ['.env'],
    }),
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => {
        const isProduction =
          configService.get<string>('NODE_ENV') === 'production';

        return {
          type: 'postgres',
          ...(isProduction
            ? {
                url: configService.get<string>('database.url'),
                ssl: {
                  rejectUnauthorized: false,
                },
              }
            : {
                host: configService.get<string>('database.host'),
                port: configService.get<number>('database.port'),
                username: configService.get<string>('database.username'),
                password: configService.get<string>('database.password'),
                database: configService.get<string>('database.database'),
                ssl: true
              }),
          synchronize: configService.get<boolean>('database.synchronize'),
          logging: configService.get<boolean>('database.logging'),
          autoLoadEntities: configService.get<boolean>(
            'database.autoLoadEntities',
          ),
        };
      },
    }),
    OrganizationModule,
    UserModule,
    AuthModule,
    WalletModule,
    ProfileSharedModule,
    LearnerProfileModule,
    ProfileSharedModule,
    LearnerProfileModule,
    EmployerProfileModule,
    TutorProfileModule,
    TutorAvailabilityModule,
    LearningMarketplaceModule,
    CommunicationModule,
    AdminModule,
    VerificationModule,
    ThrottlerModule.forRoot([
      {
        ttl: 60_000,
        limit: 100,
      },
    ]),
  ],
  controllers: [AppController],
  providers: [
    AppService,
    {
      provide: APP_GUARD,
      useClass: JwtAuthGuard,
    },
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
    {
      provide: APP_INTERCEPTOR,
      useClass: ResponseInterceptor,
    },
    GatewayRoutingProvider,
  ],
})
export class AppModule {}
