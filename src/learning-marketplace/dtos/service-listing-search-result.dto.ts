import { ApiProperty } from '@nestjs/swagger';

export class TutorSummaryDto {
  @ApiProperty({ description: 'Tutor profile id' })
  id: string;

  @ApiProperty({ description: 'Underlying user id' })
  userId: string;

  @ApiProperty()
  displayName: string;

  @ApiProperty({ nullable: true })
  photoUrl: string | null;

  @ApiProperty({ nullable: true })
  headline: string | null;

  @ApiProperty()
  yearsExperience: number;

  @ApiProperty({ nullable: true })
  country: string | null;
}

export class ServiceListingSearchItemDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  title: string;

  @ApiProperty()
  shortDescription: string;

  @ApiProperty()
  category: string;

  @ApiProperty({ nullable: true })
  subcategory: string | null;

  @ApiProperty({ type: [String] })
  tags: string[];

  @ApiProperty()
  price: string;

  @ApiProperty()
  currency: string;

  @ApiProperty()
  pricingModel: string;

  @ApiProperty()
  deliveryMode: string;

  @ApiProperty()
  engagementType: string;

  @ApiProperty({ type: [String] })
  languages: string[];

  @ApiProperty({ type: TutorSummaryDto })
  tutor: TutorSummaryDto;
}

export class ServiceListingSearchResponseDto {
  @ApiProperty({ type: [ServiceListingSearchItemDto] })
  items: ServiceListingSearchItemDto[];

  @ApiProperty()
  total: number;

  @ApiProperty()
  page: number;

  @ApiProperty()
  limit: number;

  @ApiProperty()
  pages: number;
}