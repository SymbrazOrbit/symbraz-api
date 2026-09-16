import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { User } from '../user.entity';
import { ICreateUserPayload } from '../interfaces/create-user-payload.interface';
import { UserStatus } from '../../common/enums/user-status.enum';
import { UserRole } from 'src/common/enums/user-role.enum';
import { IUpdateUserPayload } from '../interfaces/update-user-payload.interface';

@Injectable()
export class UserCoreProvider {
  constructor(
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
  ) {}

  async create(payload: ICreateUserPayload): Promise<User> {
    const existing = await this.userRepository.findOne({
      where: [{ email: payload.email }, { phone: payload.phone }],
    });

    if (existing) {
      throw new ConflictException(
        'A user with this email or phone already exists',
      );
    }

    const user = this.userRepository.create({
      ...payload,
      roles: [],
    });

    return this.userRepository.save(user);
  }

  async findById(id: string): Promise<User> {
    const user = await this.userRepository.findOne({ where: { id } });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    return user;
  }

  async findByEmail(email: string): Promise<User | null> {
    return this.userRepository.findOne({ where: { email } });
  }

  async markEmailVerified(id: string): Promise<User> {
    const user = await this.findById(id);
    user.emailVerifiedAt = new Date();
    await this.maybeActivate(user);
    return await this.userRepository.save(user);
  }

  async updateStatus(id: string, status: UserStatus): Promise<User> {
    const user = await this.findById(id);
    user.status = status;
    return this.userRepository.save(user);
  }

  async addRole(id: string, role: UserRole): Promise<User> {
    const user = await this.findById(id);
    let changed = false;

    if (!user.roles.includes(role)) {
      user.roles = [...user.roles, role];
      changed = true;
    }

    if (!user.primaryRole) {
      user.primaryRole = role;
      changed = true;
    }

    return changed ? this.userRepository.save(user) : user;
  }

  async setPrimaryRole(id: string, role: UserRole): Promise<User> {
    const user = await this.findById(id);

    if (!user.roles.includes(role)) {
      throw new BadRequestException(
        'You must hold this role before setting it as primary',
      );
    }

    user.primaryRole = role;
    return this.userRepository.save(user);
  }

  async update(id: string, payload: IUpdateUserPayload): Promise<User> {
    const user = await this.findById(id);
    Object.assign(user, payload);
    return this.userRepository.save(user);
  }

  async markPhoneVerified(id: string): Promise<User> {
    const user = await this.findById(id);
    user.phoneVerifiedAt = new Date();
    await this.maybeActivate(user);
    return await this.userRepository.save(user);
  }

  private async maybeActivate(user: User): Promise<void> {
    if (user.status !== UserStatus.PENDING_VERIFICATION) {
      return; // don't clobber suspended/restricted/etc.
    }

    const emailOk = !!user.emailVerifiedAt;
    const phoneOk = !user.phone || !!user.phoneVerifiedAt;

    if (emailOk && phoneOk) {
      user.status = UserStatus.ACTIVE;
    }
  }
}
