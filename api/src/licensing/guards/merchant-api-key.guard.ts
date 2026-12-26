import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  HttpException,
  HttpStatus,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common'
import { MerchantKeyScope } from '../licensing.constants'
import { LicensingService } from '../licensing.service'

const WINDOW_MS = 60_000
const rateBuckets = new Map<string, number[]>()

function enforceRateLimit(bucketKey: string, limitPerMinute: number): void {
  const now = Date.now()
  const cutoff = now - WINDOW_MS
  const hits = (rateBuckets.get(bucketKey) ?? []).filter((ts) => ts > cutoff)
  if (hits.length >= limitPerMinute) {
    throw new HttpException(
      {
        error: `Rate limit exceeded (${limitPerMinute} req/min). Upgrade to Pro for higher limits.`,
        code: 'RATE_LIMIT_EXCEEDED',
      },
      HttpStatus.TOO_MANY_REQUESTS,
    )
  }
  hits.push(now)
  rateBuckets.set(bucketKey, hits)
}

export function resetStoreRateLimits(): void {
  rateBuckets.clear()
}

export function extractRawApiKey(request: any): string | undefined {
  const headerKey = request.headers['x-api-key']
  const bearer = request.headers.authorization?.startsWith('Bearer ')
    ? request.headers.authorization.slice(7).trim()
    : undefined
  return (typeof headerKey === 'string' && headerKey.trim()) || bearer
}

@Injectable()
export class MerchantApiKeyGuard implements CanActivate {
  constructor(private readonly licensingService: LicensingService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest()
    const rawKey = extractRawApiKey(request)

    if (!rawKey) {
      throw new UnauthorizedException({
        error: 'Store API key required',
        code: 'API_KEY_REQUIRED',
      })
    }

    const verified = await this.licensingService.verifyMerchantApiKey(rawKey)
    if (!verified) {
      throw new UnauthorizedException({
        error: 'Invalid or revoked API key',
        code: 'API_KEY_INVALID',
      })
    }

    if (verified.scope !== MerchantKeyScope.STORE_READ) {
      throw new ForbiddenException({
        error:
          'Device keys cannot access read-only store verification endpoints. Use a Store API Key (dp_live_sec_*).',
        code: 'KEY_SCOPE_FORBIDDEN',
      })
    }

    const plan = await this.licensingService.getEffectivePlan(verified.userId)
    enforceRateLimit(
      `store:${verified.keyId.toString()}`,
      plan.limits.readApiRequestsPerMinute,
    )

    request.merchantUserId = verified.userId
    request.merchantApiKeyId = verified.keyId
    request.merchantKeyScope = verified.scope
    return true
  }
}
