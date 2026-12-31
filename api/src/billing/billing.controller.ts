import {
  Body,
  Controller,
  Get,
  Post,
  Request,
  UseGuards,
} from '@nestjs/common'
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiSecurity,
  ApiTags,
} from '@nestjs/swagger'
import { AuthGuard } from '../auth/guards/auth.guard'
import { SystemSettingsService } from '../admin/system-settings.service'
import { LicenseTier } from '../licensing/licensing.constants'
import { BillingNotificationsService } from './billing-notifications.service'
import { BillingService } from './billing.service'
import { PlanBillingCycle } from './schemas/plan-order.schema'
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
    private readonly settingsService: SystemSettingsService,
  ) {}

  @ApiOperation({
    summary: 'List the available plans',
    description: 'Public DuckPay plan catalogue.',
  })
  @ApiResponse({ status: 200, type: [PlanDTO] })
  @Get('plans')
  async getPlans(): Promise<PlansResponseDTO> {
    return (await this.billingService.getPlans()) as unknown as PlansResponseDTO
  }

  @ApiOperation({
    summary: 'Get DuckPay checkout catalog and wallet payment instructions',
  })
  @Get('catalog')
  async getCatalog() {
    const settings = await this.settingsService.getSettings()
    const enabledMethods = settings.paymentMethods.filter((m) => m.enabled)
    return {
      plans: settings.plans,
      payment: {
        accountTitle: enabledMethods[0]?.accountTitle || 'DuckPay',
        methods: enabledMethods.map((m) => ({
          id: m.id,
          label: m.label,
          accountTitle: m.accountTitle,
          number: m.number,
          note: m.note ?? '',
        })),
      },
    }
  }

  @ApiOperation({
    summary: 'Submit a direct plan upgrade order (no license key required)',
  })
  @ApiBearerAuth()
  @UseGuards(AuthGuard)
  @Post('orders')
  createOrder(
    @Request() req: any,
    @Body()
    body: {
      targetTier: LicenseTier
      billingCycle?: PlanBillingCycle
      paymentMethod: string
      transactionId: string
      senderName: string
      note?: string
    },
  ) {
    return this.billingService.createOrder(req.user, body)
  }

  @ApiOperation({
    summary: 'List the logged-in user plan upgrade orders',
  })
  @ApiBearerAuth()
  @UseGuards(AuthGuard)
  @Get('orders/me')
  listMyOrders(@Request() req: any) {
    return this.billingService.listUserOrders(req.user._id)
  }

  @ApiOperation({
    summary: 'Get your plan and usage',
    description: 'Plan summary endpoint; prefer GET /v1/licensing/me.',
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
}
