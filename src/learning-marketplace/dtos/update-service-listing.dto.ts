import { PartialType } from '@nestjs/swagger';
import { CreateServiceListingDto } from './create-service-listing.dto';

export class UpdateServiceListingDto extends PartialType(
  CreateServiceListingDto,
) {}
