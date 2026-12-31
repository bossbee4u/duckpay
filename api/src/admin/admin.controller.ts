import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Put,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common'
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger'
import { AdminGuard } from '../auth/guards/admin.guard'
import { AuthGuard } from '../auth/guards/auth.guard'
import { LicenseStatus } from '../licensing/licensing.constants'
import { LicensingService } from '../licensing/licensing.service'
import { UpsertParserRuleDto } from '../payments/payments.dto'
import { PaymentsService } from '../payments/payments.service'
import {
  AdminEmailDto,
  ExtendLicenseDto,
  MintLicenseDto,
  RevokeLicenseDto,
  UnbindLicenseDeviceDto,
} from './admin.dto'
import { AdminService } from './admin.service'

@ApiTags('admin')
@ApiBearerAuth()
@UseGuards(AuthGuard, AdminGuard)
@Controller('admin')
export class AdminController {
  constructor(
    private readonly adminService: AdminService,
    private readonly licensingService: LicensingService,
    private readonly paymentsService: PaymentsService,
  ) {}

  @Get('telemetry')
  getTelemetry() {
    return this.adminService.getTelemetry()
  }

  // --- Licenses ---

  @Post('licenses/generate')
  mintLicense(@Req() req: any, @Body() dto: MintLicenseDto) {
    return this.licensingService.mintLicense({
      createdBy: req.user._id,
      tier: dto.tier,
      validityDays: dto.validityDays,
      maxTerminals: dto.maxTerminals,
      note: dto.note,
    })
  }

  @Get('licenses')
  listLicenses(
    @Query('search') search?: string,
    @Query('status') status?: LicenseStatus,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.licensingService.listLicenses({
      search,
      status,
      page: page ? Number.parseInt(page, 10) : undefined,
      limit: limit ? Number.parseInt(limit, 10) : undefined,
    })
  }

  @Post('licenses/:licenseKey/extend')
  extendLicense(
    @Param('licenseKey') licenseKey: string,
    @Body() dto: ExtendLicenseDto,
  ) {
    return this.licensingService.extendLicense(licenseKey, dto.days)
  }

  @Post('licenses/:licenseKey/unbind-device')
  unbindDevice(
    @Param('licenseKey') licenseKey: string,
    @Body() dto: UnbindLicenseDeviceDto,
  ) {
    return this.licensingService.unbindDevice(licenseKey, dto.deviceId)
  }

  @Post('licenses/:licenseKey/revoke')
  revokeLicense(
    @Param('licenseKey') licenseKey: string,
    @Body() dto: RevokeLicenseDto,
  ) {
    return this.licensingService.revokeLicense(licenseKey, dto.reason)
  }

  // --- Admin Delegation ---

  @Get('admins')
  listAdmins() {
    return this.adminService.listAdmins()
  }

  @Post('admins/grant')
  grantAdmin(@Body() dto: AdminEmailDto) {
    return this.adminService.grantAdmin(dto.email)
  }

  @Post('admins/revoke')
  revokeAdmin(@Req() req: any, @Body() dto: AdminEmailDto) {
    return this.adminService.revokeAdmin(dto.email, req.user._id)
  }

  @Post('users/plan')
  assignUserPlan(
    @Req() req: any,
    @Body()
    body: {
      email: string
      tier: any
      validityDays?: number | null
    },
  ) {
    return this.adminService.assignUserPlan(req.user._id, body)
  }

  // --- Parser Rules ---

  @Get('parser-rules')
  listParserRules() {
    return this.paymentsService.listAllRules()
  }

  @Put('parser-rules/:provider')
  upsertParserRule(
    @Req() req: any,
    @Param('provider') provider: string,
    @Body() dto: UpsertParserRuleDto,
  ) {
    return this.paymentsService.upsertRule(provider, dto, req.user._id)
  }

  @Post('parser-rules/sync-defaults')
  syncDefaultRules() {
    return this.paymentsService.seedDefaultRules()
  }

  @Delete('parser-rules/:provider')
  deleteParserRule(@Param('provider') provider: string) {
    return this.paymentsService.deleteRule(provider)
  }
}
