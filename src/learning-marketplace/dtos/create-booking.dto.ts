import { ApiProperty } from '@nestjs/swagger';
import { IsDateString, IsEnum, IsUUID } from 'class-validator';
import { BookingType } from '../enums/booking-type.enum';

export class CreateBookingDto {
  @ApiProperty() 
  @IsUUID() 
  serviceListingId: string;

  @ApiProperty({ enum: BookingType })
  @IsEnum(BookingType)
  bookingType: BookingType;

  @ApiProperty({ example: '2026-08-10T09:00:00Z' })
  @IsDateString()
  scheduledStartAt: string;
  
  @ApiProperty({ example: '2026-08-10T10:00:00Z' })
  @IsDateString()
  scheduledEndAt: string;
}
