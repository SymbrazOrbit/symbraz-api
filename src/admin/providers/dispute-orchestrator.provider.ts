import { Injectable } from '@nestjs/common';
import { AdminService } from '../admin.service';
import { CreateDisputeDto } from '../dtos/create-dispute.dto';
import { Dispute } from '../entities/dispute.entity';
import { DisputeCategory } from '../enums/dispute-category.enum';
import { DisputeRelatedEntityType } from '../enums/dispute-related-entity-type.enum';

@Injectable()
export class DisputeOrchestratorProvider {
  constructor(private readonly adminService: AdminService) {}

  createBookingDispute(
    raisedByUserId: string,
    bookingId: string,
    reason: string,
  ): Promise<Dispute> {
    const dto: CreateDisputeDto = {
      category: DisputeCategory.SESSION,
      relatedEntityType: DisputeRelatedEntityType.BOOKING,
      relatedEntityId: bookingId,
      evidence: reason,
    };

    return this.adminService.createDispute(raisedByUserId, dto);
  }
}
