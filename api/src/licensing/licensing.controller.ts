import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common'
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger'
import { AuthGuard } from '../auth/guards/auth.guard'
import {
  ActivateLicenseDto,
  CreateDeviceKeyDto,
  RotateMerchantApiKeyDto,
} from './licensing.dto'
import { LicensingService } from './licensing.service'

@ApiTags('licensing')
@ApiBearerAuth()
@UseGuards(AuthGuard)
@Controller('licensing')
export class LicensingController {
  constructor(private readonly licensingService: LicensingService) {}

  @Get('me')
  async getMyPlan(@Req() req: any) {
    const [plan, apiKey, keys] = await Promise.all([
      this.licensingService.getEffectivePlan(req.user._id),
      this.licensingService.getMerchantApiKeySummary(req.user._id),
      this.licensingService.listKeys(req.user._id),
    ])
    return { plan, apiKey, keys }
  }

  @Get('keys')
  async listKeys(@Req() req: any) {
    return { keys: await this.licensingService.listKeys(req.user._id) }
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

  @Post('device-key/create')
  async createDeviceKey(@Req() req: any, @Body() dto: CreateDeviceKeyDto) {
    return this.licensingService.createDeviceKey(req.user._id, dto)
  }

  @Delete('keys/:id')
  async revokeKey(@Req() req: any, @Param('id') id: string) {
    return this.licensingService.revokeKey(req.user._id, id)
  }
}
