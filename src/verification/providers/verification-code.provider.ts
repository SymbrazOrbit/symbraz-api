import { randomInt, createHash } from 'node:crypto';
import { Injectable, BadRequestException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { VerificationCode } from '../entities/verification-code.entity';
import { VerificationType } from '../enums/verification-type.enum';

const CODE_LENGTH = 6;
const EXPIRY_MINUTES = 10;
const MAX_ATTEMPTS = 5;

@Injectable()
export class VerificationCodeProvider {
  constructor(
    @InjectRepository(VerificationCode)
    private readonly repo: Repository<VerificationCode>,
  ) {}

  private hash(code: string): string {
    return createHash('sha256').update(code).digest('hex');
  }

  async generate(userId: string, type: VerificationType): Promise<string> {
    // Invalidate any prior unconsumed codes of this type for this user.
    await this.repo.update(
      { userId, type, consumedAt: null as unknown as Date },
      { consumedAt: new Date() },
    );

    const code = randomInt(0, 10 ** CODE_LENGTH)
      .toString()
      .padStart(CODE_LENGTH, '0');

    const entry = this.repo.create({
      userId,
      type,
      codeHash: this.hash(code),
      expiresAt: new Date(Date.now() + EXPIRY_MINUTES * 60_000),
      attempts: 0,
    });

    await this.repo.save(entry);

    return code;
  }

  async verify(
    userId: string,
    type: VerificationType,
    code: string,
  ): Promise<void> {
    const entry = await this.repo.findOne({
      where: { userId, type, consumedAt: null as unknown as Date },
      order: { createdAt: 'DESC' },
    });

    if (!entry) {
      throw new BadRequestException(
        'No pending verification code, request a new one',
      );
    }

    if (entry.expiresAt < new Date()) {
      throw new BadRequestException('Verification code has expired');
    }

    const attemptResult = await this.repo
      .createQueryBuilder()
      .update(VerificationCode)
      .set({ attempts: () => 'attempts + 1' })
      .where('id = :id', { id: entry.id })
      .andWhere('attempts < :maxAttempts', { maxAttempts: MAX_ATTEMPTS })
      .execute();

    if (!attemptResult.affected) {
      throw new BadRequestException('Too many attempts, request a new code');
    }

    if (entry.codeHash !== this.hash(code)) {
      throw new BadRequestException('Invalid verification code');
    }

    const consumeResult = await this.repo
      .createQueryBuilder()
      .update(VerificationCode)
      .set({ consumedAt: new Date() })
      .where('id = :id', { id: entry.id })
      .andWhere('consumed_at IS NULL')
      .execute();

    if (!consumeResult.affected) {
      throw new BadRequestException(
        'No pending verification code, request a new one',
      );
    }
  }
}
