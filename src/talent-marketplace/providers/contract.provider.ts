import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Repository } from 'typeorm';
import { Contract } from '../entities/contract.entity';
import { ContractStatus } from '../enums/contract-status.enum';

@Injectable()
export class ContractProvider {
  constructor(
    @InjectRepository(Contract)
    private readonly repo: Repository<Contract>,
  ) {}

  async create(
    data: Partial<Contract>,
    manager?: EntityManager,
  ): Promise<Contract> {
    const repository = manager ? manager.getRepository(Contract) : this.repo;
    return repository.save(repository.create(data));
  }

  async findById(
    id: string,
    manager?: EntityManager,
    relations?: string[],
  ): Promise<Contract> {
    const repository = manager ? manager.getRepository(Contract) : this.repo;
    const contract = await repository.findOne({
      where: { id },
      relations: relations ?? ['employerUser', 'expertUser', 'milestones'],
    });
    if (!contract) throw new NotFoundException('Contract not found');
    return contract;
  }

  async assertPartyToContract(id: string, userId: string): Promise<Contract> {
    const contract = await this.findById(id);

    if (
      contract.employerUserId !== userId &&
      contract.expertUserId !== userId
    ) {
      throw new ForbiddenException('You are not party to this contract');
    }

    return contract;
  }

  async setStatus(
    id: string,
    status: ContractStatus,
    manager?: EntityManager,
  ): Promise<Contract> {
    const repository = manager ? manager.getRepository(Contract) : this.repo;
    const contract = await repository.findOne({ where: { id } });
    if (!contract) throw new NotFoundException('Contract not found');
    contract.status = status;
    if (status === ContractStatus.COMPLETED) contract.completedAt = new Date();
    if (status === ContractStatus.TERMINATED)
      contract.terminatedAt = new Date();
    return repository.save(contract);
  }

  async listForUser(userId: string): Promise<Contract[]> {
    return this.repo
      .createQueryBuilder('c')
      .leftJoinAndSelect('c.employerUser', 'employerUser')
      .leftJoinAndSelect('c.expertUser', 'expertUser')
      .leftJoinAndSelect('c.milestones', 'milestones')
      .where('c.employer_user_id = :userId OR c.expert_user_id = :userId', {
        userId,
      })
      .getMany();
  }
}
