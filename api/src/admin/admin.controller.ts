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
import {
  ReparseTransactionsDto,
  TestParserRuleDto,
  UpsertParserRuleDto,
} from '../payments/payments.dto'
import { PaymentsService } from '../payments/payments.service'
import {
  AdminEmailDto,
  ExtendLicenseDto,
  MintLicenseDto,
  RevokeLicenseDto,
  UnbindLicenseDeviceDto,
} from './admin.dto'
import { AdminService } from './admin.service'
import { SystemSettingsService } from './system-settings.service'
import { MailService } from '../mail/mail.service'

@ApiTags('admin')
@ApiBearerAuth()
@UseGuards(AuthGuard, AdminGuard)
@Controller('admin')
export class AdminController {
  constructor(
    private readonly adminService: AdminService,
    private readonly licensingService: LicensingService,
    private readonly paymentsService: PaymentsService,
    private readonly settingsService: SystemSettingsService,
    private readonly mailService: MailService,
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

  // --- Direct Plan Upgrade Orders ---

  @Get('orders')
  listOrders(@Query('status') status?: any) {
    return this.adminService.listOrders(status || undefined)
  }

  @Post('orders/:id/approve')
  approveOrder(@Req() req: any, @Param('id') id: string) {
    return this.adminService.approveOrder(id, req.user._id)
  }

  @Post('orders/:id/reject')
  rejectOrder(
    @Req() req: any,
    @Param('id') id: string,
    @Body() body: { reason?: string },
  ) {
    return this.adminService.rejectOrder(id, req.user._id, body?.reason)
  }

  // --- Users Directory ---

  @Get('users')
  listUsers(@Query('search') search?: string) {
    return this.adminService.listUsers(search)
  }

  // --- Live System Settings (Plans, Payment Methods, App Updates) ---

  @Get('settings')
  getSettings() {
    return this.settingsService.getSettings()
  }

  @Post('settings/plans')
  updatePlans(@Body() body: { plans: any[] }) {
    return this.settingsService.updatePlans(body.plans ?? [])
  }

  @Post('settings/payment-methods')
  updatePaymentMethods(@Body() body: { paymentMethods: any[] }) {
    return this.settingsService.updatePaymentMethods(body.paymentMethods ?? [])
  }

  @Post('settings/app-update')
  updateAppUpdate(@Body() body: any) {
    return this.settingsService.updateAppUpdate(body)
  }

  @Post('settings/checkout-footer')
  updateCheckoutFooter(@Body() body: { text?: string; url?: string }) {
    return this.settingsService.updateCheckoutFooter(body ?? {})
  }

  // --- Parser Rules & Unparsed Inbox ---

  @Get('parser-rules')
  listParserRules() {
    return this.paymentsService.listAllRules()
  }

  @Get('parser-rules/unparsed')
  listUnparsedTransactions(
    @Query('limit') limit?: string,
    @Query('packageName') packageName?: string,
  ) {
    return this.paymentsService.listUnparsedTransactions(
      limit ? Number.parseInt(limit, 10) : 50,
      packageName,
    )
  }

  @Post('parser-rules/test')
  testParserRule(@Body() dto: TestParserRuleDto) {
    return this.paymentsService.testParserRule(dto)
  }

  @Post('parser-rules/reparse')
  reparseUnparsedTransactions(@Body() dto: ReparseTransactionsDto) {
    return this.paymentsService.reparseUnparsedTransactions(dto)
  }

  @Post('parser-rules/sync-defaults')
  syncDefaultRules() {
    return this.paymentsService.seedDefaultRules()
  }

  @Put('parser-rules/:provider')
  upsertParserRule(
    @Req() req: any,
    @Param('provider') provider: string,
    @Body() dto: UpsertParserRuleDto,
  ) {
    return this.paymentsService.upsertRule(provider, dto, req.user._id)
  }

  @Delete('parser-rules/:provider')
  deleteParserRule(@Param('provider') provider: string) {
    return this.paymentsService.deleteRule(provider)
  }

  // --- Mail Diagnostics ---

  @Get('mail/recent')
  getRecentEmails(@Query('limit') limit?: string) {
    return this.mailService.getRecentEmails(
      limit ? Number.parseInt(limit, 10) : 20,
    )
  }

  @Post('mail/test')
  sendTestEmail(@Req() req: any, @Body() body: { to?: string }) {
    const target = body?.to?.trim() || req.user?.email
    return this.mailService.sendTestEmail(target)
  }
}
