import {
  Controller,
  Get,
  GoneException,
  Post,
  Request,
  UseGuards,
} from '@nestjs/common'
import {
  ApiBearerAuth,
  ApiExcludeEndpoint,
  ApiOperation,
  ApiResponse,
  ApiSecurity,
  ApiTags,
} from '@nestjs/swagger'
import { AuthGuard } from '../auth/guards/auth.guard'
import { BillingNotificationsService } from './billing-notifications.service'
import { BillingService } from './billing.service'
import {
  BillingNotificationDTO,
  CurrentSubscriptionResponseDTO,
  PlanDTO,
  PlansResponseDTO,
} from './billing.dto'

const UNAUTHORIZED_RESPONSE = {
  status: 401,
  description: 'Missing, invalid, or revoked API key.',
} as const

@ApiTags('billing')
@Controller('billing')
export class BillingController {
  constructor(
    private readonly billingService: BillingService,
    private readonly billingNotifications: BillingNotificationsService,
  ) {}

  @ApiOperation({
    summary: 'List the available plans',
    description: 'Public DuckPay plan catalogue (Free vs Pro License Keys).',
  })
  @ApiResponse({ status: 200, type: [PlanDTO] })
  @Get('plans')
  async getPlans(): Promise<PlansResponseDTO> {
    return (await this.billingService.getPlans()) as unknown as PlansResponseDTO
  }

  @ApiOperation({
    summary: 'Get your plan and usage',
    description: 'Legacy billing summary endpoint; prefer GET /v1/licensing/me.',
  })
  @ApiResponse({ status: 200, type: CurrentSubscriptionResponseDTO })
  @ApiResponse(UNAUTHORIZED_RESPONSE)
  @Get('current-subscription')
  @UseGuards(AuthGuard)
  @ApiBearerAuth()
  @ApiSecurity('x-api-key')
  async getCurrentSubscription(@Request() req: any) {
    return this.billingService.getCurrentSubscription(req.user)
  }

  @ApiOperation({
    summary: 'List billing notifications',
    description: 'Alerts raised for the account, newest first.',
  })
  @ApiResponse({ status: 200, type: [BillingNotificationDTO] })
  @ApiResponse(UNAUTHORIZED_RESPONSE)
  @Get('notifications')
  @UseGuards(AuthGuard)
  @ApiBearerAuth()
  @ApiSecurity('x-api-key')
  async listNotifications(@Request() req: any) {
    return this.billingNotifications.listForUser(req.user._id)
  }

  @ApiExcludeEndpoint()
  @Post('checkout')
  checkoutRemoved() {
    throw new GoneException({
      error: 'Polar.sh checkout has been removed. Activate a DP-LIVE-* license key via POST /api/v1/licensing/activate.',
      code: 'POLAR_REMOVED',
    })
  }

  @ApiExcludeEndpoint()
  @Post('change-plan')
  changePlanRemoved() {
    throw new GoneException({
      error: 'Plan changes now use DuckPay DP-LIVE-* license keys via POST /api/v1/licensing/activate.',
      code: 'POLAR_REMOVED',
    })
  }

  @ApiExcludeEndpoint()
  @Post('webhook/polar')
  polarWebhookRemoved() {
    throw new GoneException({
      error: 'Polar.sh webhooks have been removed.',
      code: 'POLAR_REMOVED',
    })
  }
}
