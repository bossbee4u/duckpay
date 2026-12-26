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

  @ApiBearerAuth()
  @UseGuards(AuthGuard)
  @Post('ingest')
  async ingest(@Req() req: any, @Body() dto: IngestPaymentDto) {
    return this.paymentsService.ingestNotification(req.user._id, dto)
  }

  @ApiBearerAuth()
  @UseGuards(AuthGuard)
  @Post('heartbeat')
  async heartbeat(@Req() req: any, @Body() dto: PaymentHeartbeatDto) {
    return this.paymentsService.recordHeartbeat(req.user._id, dto)
  }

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

  @ApiBearerAuth()
  @UseGuards(AuthGuard)
  @Get('parser-rules')
  async getParserRules() {
    return { rules: await this.paymentsService.getActiveRules() }
  }

  @Get('presets')
  getPresets() {
    return {
      wallets: PRESET_PAKISTANI_WALLETS,
      blockedPackages: [...BLOCKED_PACKAGES],
      blockedSubstrings: [...BLOCKED_PACKAGE_SUBSTRINGS],
    }
  }

  @ApiBearerAuth()
  @UseGuards(AuthGuard)
  @Post('webhook/test')
  async testWebhook(@Req() req: any) {
    return this.paymentsService.sendTestPaymentWebhook(req.user._id)
  }

  // --- Server-to-server merchant API endpoints ---

  @ApiSecurity('x-api-key')
  @UseGuards(MerchantApiKeyGuard)
  @HttpCode(HttpStatus.OK)
  @Post('verify')
  async verify(@Req() req: any, @Body() dto: VerifyPaymentDto) {
    return this.paymentsService.verifyAndClaimPayment(req.merchantUserId, dto)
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
}
