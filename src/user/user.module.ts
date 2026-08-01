import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { User } from './user.entity';
import { UserService } from './user.service';
import { UserCoreProvider } from './providers/user-core.provider';
import { UserController } from './user.controller';

@Module({
  imports: [TypeOrmModule.forFeature([User])],
  providers: [UserService, UserCoreProvider],
  controllers: [UserController],
  exports: [UserService],
})
export class UserModule {}
