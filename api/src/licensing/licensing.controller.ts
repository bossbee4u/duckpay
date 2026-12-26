import { Body, Controller, Get, Post, Req, UseGuards } from '@nestjs/common'
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger'
import { AuthGuard } from '../auth/guards/auth.guard'
import { LicensingService } from './licensing.service'
import { ActivateLicenseDto, RotateMerchantApiKeyDto } from './licensing.dto'

@ApiTags('licensing')
@ApiBearerAuth()
@UseGuards(AuthGuard)
@Controller('licensing')
export class LicensingController {
  constructor(private readonly licensingService: LicensingService) {}

  @Get('me')
  async getMyPlan(@Req() req: any) {
    const [plan, apiKey] = await Promise.all([
      this.licensingService.getEffectivePlan(req.user._id),
      this.licensingService.getMerchantApiKeySummary(req.user._id),
    ])
    return { plan, apiKey }
  }

  @Post('activate')
  async activate(@Req() req: any, @Body() dto: ActivateLicenseDto) {
    const license = await this.licensingService.activateLicense(
      req.user._id,
      dto.licenseKey,
      dto.businessName,
    )
    return {
      licenseKey: license.licenseKey,
      tier: license.tier,
      status: license.status,
      maxTerminals: license.maxTerminals,
      businessName: license.businessName ?? null,
      expiresAt: license.expiresAt,
    }
  }

  @Post('api-key/rotate')
  async rotateApiKey(@Req() req: any, @Body() dto: RotateMerchantApiKeyDto) {
    return this.licensingService.rotateMerchantApiKey(req.user._id, dto.label)
  }
}
