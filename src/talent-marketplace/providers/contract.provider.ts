import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Contract } from '../entities/contract.entity';
import { ContractStatus } from '../enums/contract-status.enum';

@Injectable()
export class ContractProvider {
  constructor(@InjectRepository(Contract) private readonly repo: Repository<Contract>) {}

  async create(data: Partial<Contract>): Promise<Contract> {
    return this.repo.save(this.repo.create(data));
  }

  async findById(id: string): Promise<Contract> {
    const contract = await this.repo.findOne({ where: { id } });
    if (!contract) throw new NotFoundException('Contract not found');
    return contract;
  }

  async setStatus(id: string, status: ContractStatus): Promise<Contract> {
    const contract = await this.findById(id);
    contract.status = status;
    if (status === ContractStatus.COMPLETED) contract.completedAt = new Date();
    if (status === ContractStatus.TERMINATED) contract.terminatedAt = new Date();
    return this.repo.save(contract);
  }

  async listForUser(userId: string): Promise<Contract[]> {
    return this.repo
      .createQueryBuilder('c')
      .where('c.employer_user_id = :userId OR c.expert_user_id = :userId', { userId })
      .getMany();
  }
}