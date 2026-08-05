import { AccountType } from '../../common/enums/account-type.enum';
import { UserStatus } from '../../common/enums/user-status.enum';
import { UserRole } from '../../common/enums/user-role.enum';
import { type ISocialLinks } from '../interfaces/social-links.interface';
import { User } from '../user.entity';
import { ApiProperty } from '@nestjs/swagger';

export class UserResponseDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  firstName: string;

  @ApiProperty()
  lastName: string;

  @ApiProperty()
  displayName: string;

  @ApiProperty()
  email: string;

  @ApiProperty()
  phone: string;

  @ApiProperty({ nullable: true })
  country: string;

  @ApiProperty({ nullable: true })
  state: string;

  @ApiProperty({ nullable: true })
  city: string;

  @ApiProperty({ nullable: true })
  timezone: string;

  @ApiProperty({ nullable: true })
  preferredLanguage: string;

  @ApiProperty({ nullable: true })
  photoUrl: string;

  @ApiProperty({ nullable: true })
  bio: string;

  @ApiProperty({ nullable: true })
  website: string;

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

  @ApiProperty({ nullable: true })
  headline: string;

  @ApiProperty({ enum: AccountType })
  accountType: AccountType;

  @ApiProperty({ enum: UserStatus })
  status: UserStatus;

  @ApiProperty({ enum: UserRole, isArray: true })
  roles: UserRole[];

  @ApiProperty({ enum: UserRole, nullable: true })
  primaryRole: UserRole | null;

  @ApiProperty({ nullable: true })
  emailVerifiedAt: Date;

  @ApiProperty({ nullable: true })
  phoneVerifiedAt: Date;

  @ApiProperty()
  twoFactorEnabled: boolean;

  @ApiProperty()
  createdAt: Date;

  static fromEntity(user: User): UserResponseDto {
    const dto = new UserResponseDto();

    dto.id = user.id;
    dto.firstName = user.firstName;
    dto.lastName = user.lastName;
    dto.displayName = user.displayName;
    dto.email = user.email;
    dto.phone = user.phone;
    dto.country = user.country;
    dto.state = user.state;
    dto.city = user.city;
    dto.timezone = user.timezone;
    dto.preferredLanguage = user.preferredLanguage;
    dto.photoUrl = user.photoUrl;
    dto.bio = user.bio;
    dto.website = user.website;
    dto.socialLinks = user.socialLinks;
    dto.headline = user.headline;
    dto.accountType = user.accountType;
    dto.status = user.status;
    dto.roles = user.roles;
    dto.primaryRole = user.primaryRole;
    dto.emailVerifiedAt = user.emailVerifiedAt;
    dto.phoneVerifiedAt = user.phoneVerifiedAt;
    dto.twoFactorEnabled = user.twoFactorEnabled;
    dto.createdAt = user.createdAt;

    return dto;
  }
}
