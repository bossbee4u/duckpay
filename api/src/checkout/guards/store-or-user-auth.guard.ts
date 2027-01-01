import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common'
import { AuthGuard } from '../../auth/guards/auth.guard'
import {
  extractRawApiKey,
  MerchantApiKeyGuard,
} from '../../licensing/guards/merchant-api-key.guard'

function isStoreApiKeyToken(token: string | undefined): boolean {
  if (!token) return false
  return token.startsWith('sk_live_') || token.startsWith('dp_live_sec_')
}

/**
 * Allows either a Store API Key (x-api-key or Authorization: Bearer sk_live_*)
 * for online store servers, OR a Dashboard JWT session (AuthGuard) for
 * merchants creating Payment Links from the dashboard.
 */
@Injectable()
export class StoreOrUserAuthGuard implements CanActivate {
  constructor(
    private readonly merchantApiKeyGuard: MerchantApiKeyGuard,
    private readonly authGuard: AuthGuard,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest()
    const hasXApiKey =
      typeof request.headers['x-api-key'] === 'string' &&
      request.headers['x-api-key'].trim().length > 0
    const rawKey = extractRawApiKey(request)

    if (hasXApiKey || isStoreApiKeyToken(rawKey)) {
      const ok = await this.merchantApiKeyGuard.canActivate(context)
      if (ok) {
        request.checkoutUserId = String(request.merchantUserId)
        request.checkoutAuthSource = 'API'
      }
      return ok
    }

    const ok = await this.authGuard.canActivate(context)
    if (ok) {
      request.checkoutUserId = String(request.user._id)
      request.checkoutAuthSource = 'PAYMENT_LINK'
    }
    return ok
  }
}
