import { ApiProperty } from '@nestjs/swagger';

export class WebhookAcknowledgedDto {
  @ApiProperty({
    description:
      'Always true for a successfully verified, acknowledged webhook event',
    example: true,
  })
  received: boolean;
}
