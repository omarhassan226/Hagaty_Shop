import { SetMetadata } from '@nestjs/common';
import type { Permission } from '@hagaty/shared-types';

export const REQUIRED_PERMISSIONS_KEY = 'hagaty_required_permissions';

export const RequirePermissions = (...permissions: Permission[]) =>
  SetMetadata(REQUIRED_PERMISSIONS_KEY, permissions);
