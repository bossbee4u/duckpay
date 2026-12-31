import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common'
import { AuthGuard } from '../../auth/guards/auth.guard'
import {
  BRAND_API_KEY_PREFIX,
  BRAND_DEVICE_KEY_PREFIX,
} from '../../common/brand'
import { MerchantKeyScope } from '../licensing.constants'
import { LicensingService } from '../licensing.service'
import { extractRawApiKey } from './merchant-api-key.guard'

/**
 * Allows either a linked Android device key (dp_dev_*, DEVICE_INGEST scope)
 * OR a logged-in dashboard JWT session. Explicitly blocks read-only Store API keys.
 */
@Injectable()
export class DeviceIngestGuard implements CanActivate {
  constructor(
    private readonly licensingService: LicensingService,
    private readonly authGuard: AuthGuard,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest()
    const rawKey = extractRawApiKey(request)

    if (
      rawKey &&
      (rawKey.startsWith(BRAND_API_KEY_PREFIX) || rawKey.startsWith('dp_live_sec_'))
    ) {
      throw new ForbiddenException({
        error:
          'Read-only store API keys cannot ingest payments or send device heartbeats.',
        code: 'KEY_SCOPE_FORBIDDEN',
      })
    }

    if (rawKey && rawKey.startsWith('dp_')) {
      const verified = await this.licensingService.verifyMerchantApiKey(rawKey)
      if (!verified) {
        throw new UnauthorizedException({
          error: 'Invalid or revoked key',
          code: 'API_KEY_INVALID',
        })
      }
      if (verified.scope !== MerchantKeyScope.DEVICE_INGEST) {
        throw new ForbiddenException({
          error: `Read-only store keys cannot ingest payments or send device heartbeats. Use a Device Key (${BRAND_DEVICE_KEY_PREFIX}*).`,
          code: 'KEY_SCOPE_FORBIDDEN',
        })
      }
      request.user = { _id: verified.userId }
      request.deviceKeyId = verified.keyId
      request.deviceKeyBoundId = verified.deviceId
      return true
    }

    return this.authGuard.canActivate(context)
  }
}
