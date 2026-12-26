import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common'
import { isBootstrapAdminEmail } from '../../common/brand'
import { UserRole } from '../../users/user-roles.enum'

export function isAdminUser(user?: {
  role?: string | null
  email?: string | null
  emailVerifiedAt?: Date | string | null
}): boolean {
  if (!user) return false
  if (user.role === UserRole.ADMIN) return true
  return Boolean(user.emailVerifiedAt && isBootstrapAdminEmail(user.email))
}

@Injectable()
export class AdminGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest()
    const user = request.user
    if (!user) {
      throw new UnauthorizedException({
        error: 'Unauthorized',
        code: 'AUTH_INVALID',
      })
    }
    if (!isAdminUser(user)) {
      throw new ForbiddenException({
        error: 'Admin access required',
        code: 'ADMIN_REQUIRED',
      })
    }
    return true
  }
}
