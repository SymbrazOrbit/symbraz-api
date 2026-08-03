import { ApiProperty } from '@nestjs/swagger';
import { IsEnum, IsOptional, IsString, IsUUID } from 'class-validator';
import { DisputeCategory } from '../enums/dispute-category.enum';
import { DisputeRelatedEntityType } from '../enums/dispute-related-entity-type.enum';

export class CreateDisputeDto {
  @ApiProperty({
    enum: DisputeCategory,
    description: 'Category of the dispute being filed',
    example: DisputeCategory.SESSION,
  })
  @IsEnum(DisputeCategory)
  category: DisputeCategory;

  @ApiProperty({
    enum: DisputeRelatedEntityType,
    description:
      'Type of entity the dispute is filed against. The caller must be a party to the referenced entity: ' +
      'learner or tutor on a booking, employer or expert on a contract.',
    example: DisputeRelatedEntityType.BOOKING,
  })
  @IsEnum(DisputeRelatedEntityType)
  relatedEntityType: DisputeRelatedEntityType;

  @ApiProperty({
    description:
      'UUID of the booking or contract the dispute relates to. ' +
      'Filing against a booking or contract the caller is not a party to returns 403.',
    format: 'uuid',
  })
  @IsUUID()
  relatedEntityId: string;

  @ApiProperty({
    required: false,
    description:
      'Optional escrow hold linked to the referenced entity. When provided it must belong to the ' +
      'same booking or contract, otherwise the dispute is rejected.',
    format: 'uuid',
  })
  @IsOptional()
  @IsUUID()
  escrowHoldId?: string;

  @ApiProperty({
    description: 'Evidence and supporting details for the dispute',
    example:
      'Session was not delivered as scheduled. Attached chat log and payment reference.',
  })
  @IsString()
  evidence: string;
}
