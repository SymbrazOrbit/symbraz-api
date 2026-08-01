import { SetMetadata } from '@nestjs/common';
import { PermissionVerb } from '../../common/enums/permission-verb.enum';

export const ORG_PERMISSIONS_KEY = 'orgPermissions';

export const RequireOrgPermission = (...permissions: PermissionVerb[]) =>
  SetMetadata(ORG_PERMISSIONS_KEY, permissions);
