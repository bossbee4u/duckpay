import {
  Body,
  Controller,
  Get,
  Headers,
  Param,
  Post,
  Put,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common'
import { ApiBearerAuth, ApiSecurity, ApiTags } from '@nestjs/swagger'
import { AuthGuard } from '../auth/guards/auth.guard'
import {
  CreateCheckoutSessionDto,
  UpdateCheckoutConfigDto,
  VerifyCheckoutSessionDto,
} from './checkout.dto'
import { CheckoutService } from './checkout.service'
import { StoreOrUserAuthGuard } from './guards/store-or-user-auth.guard'

@ApiTags('checkout')
@Controller('checkout')
export class CheckoutController {
  constructor(private readonly checkoutService: CheckoutService) {}

  // --- Merchant Checkout Config (Dashboard JWT only) ---

  @ApiBearerAuth()
  @UseGuards(AuthGuard)
  @Get('config')
  getConfig(@Req() req: any) {
    return this.checkoutService.getMerchantConfig(String(req.user._id))
  }

  @ApiBearerAuth()
  @UseGuards(AuthGuard)
  @Put('config')
  updateConfig(@Req() req: any, @Body() dto: UpdateCheckoutConfigDto) {
    return this.checkoutService.updateMerchantConfig(String(req.user._id), dto)
  }

  // --- Checkout Sessions & Payment Links (Store sk_live_* OR Dashboard JWT) ---

  @ApiBearerAuth()
  @ApiSecurity('x-api-key')
  @UseGuards(StoreOrUserAuthGuard)
  @Post('sessions')
  createSession(
    @Req() req: any,
    @Body() dto: CreateCheckoutSessionDto,
    @Headers('idempotency-key') idempotencyKey?: string,
  ) {
    return this.checkoutService.createSession(
      req.checkoutUserId,
      req.checkoutAuthSource,
      dto,
      idempotencyKey,
    )
  }

  @ApiBearerAuth()
  @UseGuards(AuthGuard)
  @Get('sessions')
  listSessions(@Req() req: any, @Query('limit') limit?: string) {
    const parsed = limit ? Number.parseInt(limit, 10) : 30
    return this.checkoutService.listSessions(
      String(req.user._id),
      Number.isFinite(parsed) ? parsed : 30,
    )
  }

  @ApiBearerAuth()
  @ApiSecurity('x-api-key')
  @UseGuards(StoreOrUserAuthGuard)
  @Get('sessions/:sessionId')
  getSession(@Req() req: any, @Param('sessionId') sessionId: string) {
    return this.checkoutService.getSessionForMerchant(
      req.checkoutUserId,
      sessionId,
    )
  }

  // --- Public Buyer Endpoints (No Auth, Scoped Strictly to :sessionId) ---

  @Get('public/:sessionId')
  getPublicSession(@Param('sessionId') sessionId: string) {
    return this.checkoutService.getPublicSession(sessionId)
  }

  @Post('public/:sessionId/verify')
  verifyPublicSession(
    @Param('sessionId') sessionId: string,
    @Body() dto: VerifyCheckoutSessionDto,
  ) {
    return this.checkoutService.verifyPublicSession(sessionId, dto)
  }
}
