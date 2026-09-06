import { Injectable } from '@nestjs/common';
import { UserCoreProvider } from './providers/user-core.provider';
import { ICreateUserPayload } from './interfaces/create-user-payload.interface';
import { User } from './user.entity';
import { UserStatus } from '../common/enums/user-status.enum';
import { UserRole } from 'src/common/enums/user-role.enum';
import { IUpdateUserPayload } from './interfaces/update-user-payload.interface';

@Injectable()
export class UserService {
  constructor(private readonly coreProvider: UserCoreProvider) {}

  async createUser(payload: ICreateUserPayload): Promise<User> {
    return this.coreProvider.create(payload);
  }

  async getById(id: string): Promise<User> {
    return this.coreProvider.findById(id);
  }

  async getByEmail(email: string): Promise<User | null> {
    return this.coreProvider.findByEmail(email);
  }

  async markEmailVerified(id: string): Promise<User> {
    return this.coreProvider.markEmailVerified(id);
  }

  async updateStatus(id: string, status: UserStatus): Promise<User> {
    return this.coreProvider.updateStatus(id, status);
  }

  async addRole(id: string, role: UserRole): Promise<User> {
    return this.coreProvider.addRole(id, role);
  }

  async setPrimaryRole(id: string, role: UserRole): Promise<User> {
    return this.coreProvider.setPrimaryRole(id, role);
  }

  async updateMe(id: string, payload: IUpdateUserPayload): Promise<User> {
    return this.coreProvider.update(id, payload);
  }

  async markPhoneVerified(id: string): Promise<User> {
    return this.coreProvider.markPhoneVerified(id);
  }
}
