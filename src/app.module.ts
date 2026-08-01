import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { OrganizationModule } from './organization/organization.module';
import { OrganizationCoreProvider } from './organization/providers/organization-core.provider';
import { ConfigModule, ConfigService } from '@nestjs/config';
import databaseConfig from './config/database.config';
import appConfig from './config/app.config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { UserCoreProvider } from './user/providers/user-core.provider';
import { UserService } from './user/user.service';
import { UserModule } from './user/user.module';
import { JwtProvider } from './auth/providers/jwt.provider';
import { PasswordProvider } from './auth/providers/password.provider';
import { RefreshTokenProvider } from './auth/providers/refresh-token.provider';
import { AuthService } from './auth/auth.service';
import { AuthController } from './auth/auth.controller';
import { AuthModule } from './auth/auth.module';
import { JwtAuthGuard } from './auth/guards/jwt-auth.guard';
import { APP_GUARD } from '@nestjs/core';
import { GatewayRoutingProvider } from './wallet/providers/gateway-routing.provider';
import { WalletCoreProvider } from './wallet/providers/wallet-core.provider';
import { WalletLedgerProvider } from './wallet/providers/wallet-ledger.provider';
import { EscrowProvider } from './wallet/providers/escrow.provider';
import { WalletService } from './wallet/wallet.service';
import { WalletController } from './wallet/wallet.controller';
import { WalletModule } from './wallet/wallet.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      load: [databaseConfig, appConfig],
      envFilePath: ['.env'],
    }),
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        type: 'postgres',
        host: configService.get<string>('database.host'),
        port: configService.get<number>('database.port'),
        username: configService.get<string>('database.username'),
        password: configService.get<string>('database.password'),
        database: configService.get<string>('database.database'),
        synchronize: configService.get<boolean>('database.synchronize'),
        logging: configService.get<boolean>('database.logging'),
        autoLoadEntities: configService.get<boolean>(
          'database.autoLoadEntities',
        ),
      }),
    }),
    OrganizationModule,
    UserModule,
    AuthModule,
    WalletModule,
  ],
  controllers: [AppController, AuthController, WalletController],
  providers: [
    AppService,
    {
      provide: APP_GUARD,
      useClass: JwtAuthGuard,
    },
    GatewayRoutingProvider,
  ],
})
export class AppModule {}
