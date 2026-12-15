import { ApiProperty } from '@nestjs/swagger';
import { AccountType } from '../../common/enums/account-type.enum';
import { UserStatus } from '../../common/enums/user-status.enum';
import { UserRole } from '../../common/enums/user-role.enum';
import { type ISocialLinks } from '../interfaces/social-links.interface';
import { User } from '../user.entity';

export class AdminUserResponseDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  firstName: string;

  @ApiProperty()
  lastName: string;

  @ApiProperty()
  displayName: string;

  @ApiProperty({ nullable: true, type: String })
  country: string | null;

  @ApiProperty({ nullable: true, type: String })
  state: string | null;

  @ApiProperty({ nullable: true, type: String })
  city: string | null;

  @ApiProperty({ nullable: true, type: String })
  timezone: string | null;

  @ApiProperty({ nullable: true, type: String })
  preferredLanguage: string | null;

  @ApiProperty({ nullable: true, type: String })
  photoUrl: string | null;

  @ApiProperty({ nullable: true, type: String })
  bio: string | null;

  @ApiProperty({ nullable: true, type: String })
  website: string | null;

  @ApiProperty({
    nullable: true,
    type: 'object',
    additionalProperties: false,
    properties: {
      linkedin: { type: 'string', nullable: true },
      twitter: { type: 'string', nullable: true },
      github: { type: 'string', nullable: true },
      website: { type: 'string', nullable: true },
      facebook: { type: 'string', nullable: true },
      instagram: { type: 'string', nullable: true },
    },
  })
  socialLinks: ISocialLinks;

  @ApiProperty({ nullable: true, type: String })
  headline: string | null;

  @ApiProperty({ enum: AccountType })
  accountType: AccountType;

  @ApiProperty({ enum: UserStatus })
  status: UserStatus;

  @ApiProperty({ enum: UserRole, isArray: true })
  roles: UserRole[];

  @ApiProperty({ enum: UserRole, nullable: true })
  primaryRole: UserRole | null;

  @ApiProperty({ nullable: true, type: Date })
  emailVerifiedAt: Date | null;

  @ApiProperty({ nullable: true, type: Date })
  phoneVerifiedAt: Date | null;

  @ApiProperty()
  twoFactorEnabled: boolean;

  @ApiProperty()
  createdAt: Date;

  static fromEntity(user: User): AdminUserResponseDto {
    const dto = new AdminUserResponseDto();
    dto.id = user.id;
    dto.firstName = user.firstName;
    dto.lastName = user.lastName;
    dto.displayName = user.displayName;
    dto.country = user.country ?? null;
    dto.state = user.state ?? null;
    dto.city = user.city ?? null;
    dto.timezone = user.timezone ?? null;
    dto.preferredLanguage = user.preferredLanguage ?? null;
    dto.photoUrl = user.photoUrl ?? null;
    dto.bio = user.bio ?? null;
    dto.website = user.website ?? null;
    dto.socialLinks = user.socialLinks;
    dto.headline = user.headline ?? null;
    dto.accountType = user.accountType;
    dto.status = user.status;
    dto.roles = user.roles ?? [];
    dto.primaryRole = user.primaryRole ?? null;
    dto.emailVerifiedAt = user.emailVerifiedAt ?? null;
    dto.phoneVerifiedAt = user.phoneVerifiedAt ?? null;
    dto.twoFactorEnabled = user.twoFactorEnabled;
    dto.createdAt = user.createdAt;
    return dto;
  }
}
