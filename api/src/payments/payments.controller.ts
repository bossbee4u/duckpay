import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common'
import { ApiBearerAuth, ApiSecurity, ApiTags } from '@nestjs/swagger'
import { AuthGuard } from '../auth/guards/auth.guard'
import { DeviceIngestGuard } from '../licensing/guards/device-ingest.guard'
import { MerchantApiKeyGuard } from '../licensing/guards/merchant-api-key.guard'
import { PaymentTransactionStatus } from './parser-engine'
import {
  IngestPaymentDto,
  PaymentHeartbeatDto,
  VerifyPaymentDto,
} from './payments.dto'
import { PaymentsService } from './payments.service'
import {
  BLOCKED_PACKAGES,
  BLOCKED_PACKAGE_SUBSTRINGS,
  PRESET_PAKISTANI_WALLETS,
} from './security-guards'

@ApiTags('payments')
@Controller('payments')
export class PaymentsController {
  constructor(private readonly paymentsService: PaymentsService) {}

  // --- Collector device endpoints (dp_dev_* Device Key OR dashboard JWT) ---

  @ApiSecurity('x-api-key')
  @UseGuards(DeviceIngestGuard)
  @Post('ingest')
  async ingest(@Req() req: any, @Body() dto: IngestPaymentDto) {
    return this.paymentsService.ingestNotification(req.user._id, dto)
  }

  @ApiSecurity('x-api-key')
  @UseGuards(DeviceIngestGuard)
  @Post('heartbeat')
  async heartbeat(@Req() req: any, @Body() dto: PaymentHeartbeatDto) {
    return this.paymentsService.recordHeartbeat(req.user._id, dto)
  }

  @ApiSecurity('x-api-key')
  @UseGuards(DeviceIngestGuard)
  @Get('parser-rules')
  async getParserRules() {
    return { rules: await this.paymentsService.getActiveRules() }
  }

  // --- Dashboard JWT endpoints ---

  @ApiBearerAuth()
  @UseGuards(AuthGuard)
  @Get('transactions')
  async listTransactions(
    @Req() req: any,
    @Query('search') search?: string,
    @Query('status') status?: PaymentTransactionStatus,
    @Query('provider') provider?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.paymentsService.listTransactions(req.user._id, {
      search,
      status,
      provider,
      page: page ? Number.parseInt(page, 10) : undefined,
      limit: limit ? Number.parseInt(limit, 10) : undefined,
    })
  }

  @Get('presets')
  getPresets() {
    return {
      wallets: PRESET_PAKISTANI_WALLETS,
      blockedPackages: [...BLOCKED_PACKAGES],
      blockedSubstrings: [...BLOCKED_PACKAGE_SUBSTRINGS],
    }
  }

  @Get('app-version')
  getAppVersion() {
    const versionCode = Number.parseInt(
      process.env.LATEST_APP_VERSION_CODE ?? '1',
      10,
    )
    return {
      versionCode: Number.isFinite(versionCode) ? versionCode : 1,
      versionName: process.env.LATEST_APP_VERSION_NAME?.trim() || '1.0.0',
      apkUrl: process.env.LATEST_APP_APK_URL?.trim() || '',
      releaseNotes:
        process.env.LATEST_APP_RELEASE_NOTES?.trim() ||
        'Improved reliability and bug fixes.',
    }
  }

  @ApiBearerAuth()
  @UseGuards(AuthGuard)
  @Post('webhook/test')
  async testWebhook(@Req() req: any) {
    return this.paymentsService.sendTestPaymentWebhook(req.user._id)
  }

  // --- Strictly read-only Store API endpoints (dp_live_sec_* STORE_READ key ONLY) ---

  @ApiSecurity('x-api-key')
  @UseGuards(MerchantApiKeyGuard)
  @Get('verify')
  async verifyGet(
    @Req() req: any,
    @Query('transactionId') transactionId?: string,
    @Query('provider') provider?: string,
    @Query('amount') amount?: string,
    @Query('senderName') senderName?: string,
    @Query('date') date?: string,
    @Query('from') from?: string,
    @Query('to') to?: string,
    @Query('windowMinutes') windowMinutes?: string,
  ) {
    return this.paymentsService.verifyPaymentReadOnly(req.merchantUserId, {
      transactionId,
      provider,
      amount: amount ? Number.parseFloat(amount) : undefined,
      senderName,
      date,
      from,
      to,
      windowMinutes: windowMinutes ? Number.parseInt(windowMinutes, 10) : undefined,
    })
  }

  @ApiSecurity('x-api-key')
  @UseGuards(MerchantApiKeyGuard)
  @HttpCode(HttpStatus.OK)
  @Post('verify')
  async verifyPost(@Req() req: any, @Body() dto: VerifyPaymentDto) {
    return this.paymentsService.verifyPaymentReadOnly(req.merchantUserId, dto)
  }

  @ApiSecurity('x-api-key')
  @UseGuards(MerchantApiKeyGuard)
  @Get('check')
  async check(
    @Req() req: any,
    @Query('transactionId') transactionId: string,
    @Query('provider') provider?: string,
  ) {
    return this.paymentsService.checkPaymentStatus(
      req.merchantUserId,
      transactionId,
      provider,
    )
  }

  @ApiSecurity('x-api-key')
  @UseGuards(MerchantApiKeyGuard)
  @Get('store/transactions')
  async listStoreTransactions(
    @Req() req: any,
    @Query('search') search?: string,
    @Query('provider') provider?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.paymentsService.listTransactions(req.merchantUserId, {
      search,
      provider,
      page: page ? Number.parseInt(page, 10) : undefined,
      limit: limit ? Number.parseInt(limit, 10) : undefined,
      excludeQuotaLocked: true,
    })
  }
}
