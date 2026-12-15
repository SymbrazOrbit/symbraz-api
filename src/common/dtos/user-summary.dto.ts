import { ApiProperty } from '@nestjs/swagger';
import { User } from '../../user/user.entity';

type UserSummarySource = Pick<User, 'id' | 'displayName' | 'photoUrl'>;

export class UserSummaryDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  displayName: string;

  @ApiProperty({ nullable: true, type: String })
  photoUrl: string | null;

  static fromUser(user: UserSummarySource): UserSummaryDto {
    const dto = new UserSummaryDto();
    dto.id = user.id;
    dto.displayName = user.displayName;
    dto.photoUrl = user.photoUrl ?? null;
    return dto;
  }
}
