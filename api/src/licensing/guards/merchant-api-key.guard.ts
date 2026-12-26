import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common'
import { LicensingService } from '../licensing.service'

@Injectable()
export class MerchantApiKeyGuard implements CanActivate {
  constructor(private readonly licensingService: LicensingService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest()
    const headerKey = request.headers['x-api-key']
    const bearer = request.headers.authorization?.startsWith('Bearer ')
      ? request.headers.authorization.slice(7).trim()
      : undefined
    const rawKey = (typeof headerKey === 'string' && headerKey.trim()) || bearer

    if (!rawKey) {
      throw new UnauthorizedException({
        error: 'Merchant API key required',
        code: 'API_KEY_REQUIRED',
      })
    }

    const verified = await this.licensingService.verifyMerchantApiKey(rawKey)
    if (!verified) {
      throw new UnauthorizedException({
        error: 'Invalid or revoked merchant API key',
        code: 'API_KEY_INVALID',
      })
    }

    request.merchantUserId = verified.userId
    request.merchantApiKeyId = verified.keyId
    return true
  }
}
