import { Injectable } from '@nestjs/common'
import { InjectModel } from '@nestjs/mongoose'
import { Model, Types } from 'mongoose'
import { Plan, PlanDocument } from './schemas/plan.schema'
import {
  Subscription,
  SubscriptionDocument,
} from './schemas/subscription.schema'
import {
  BillingNotificationsService,
  BillingNotificationType,
} from './billing-notifications.service'
import {
  LicenseTier,
  TIER_DEFAULTS,
} from '../licensing/licensing.constants'

export const PAID_MONTHLY_LIMIT_MULTIPLIER = 1.1

export function defaultWebhookLimit(): number {
  const raw = parseInt(process.env.MAX_WEBHOOKS_PER_USER ?? '5', 10)
  if (raw === -1) return -1
  if (Number.isNaN(raw) || raw < 1) return 5
  return raw
}

export function toDate(value?: string | Date | null): Date | null {
  if (!value) return null
  const d = value instanceof Date ? value : new Date(value)
  return Number.isNaN(d.getTime()) ? null : d
}

/**
 * Lean DuckPay BillingService (Polar.sh removed).
 * Legacy callers (gateway, webhook, device-links, notifications) read
 * plan limits through this service while licensing/ manages DP-LIVE-* keys.
 */
@Injectable()
export class BillingService {
  constructor(
    @InjectModel(Plan.name) private readonly planModel: Model<PlanDocument>,
    @InjectModel(Subscription.name)
    private readonly subscriptionModel: Model<SubscriptionDocument>,
    private readonly billingNotifications: BillingNotificationsService,
  ) {}

  async getPlans() {
    const dbPlans = await this.planModel.find({ isActive: true }).lean()
    if (dbPlans.length > 0) return dbPlans
    return [
      {
        name: 'free',
        displayName: 'Free',
        isActive: true,
        monthlyPrice: 0,
        yearlyPrice: 0,
        deviceLimit: TIER_DEFAULTS[LicenseTier.FREE].maxTerminals,
        monthlyLimit: TIER_DEFAULTS[LicenseTier.FREE].monthlyCapturedPayments,
        webhookLimit: defaultWebhookLimit(),
      },
      {
        name: 'pro',
        displayName: 'Pro (License Key)',
        isActive: true,
        monthlyPrice: 0,
        yearlyPrice: 0,
        deviceLimit: TIER_DEFAULTS[LicenseTier.PRO].maxTerminals,
        monthlyLimit: -1,
        webhookLimit: -1,
      },
    ]
  }

  async getCurrentSubscription(user: any) {
    const subscription = await this.subscriptionModel
      .findOne({ user: user._id, isActive: true })
      .populate('plan')
      .lean()

    if (subscription) {
      return {
        ...subscription,
        usage: {
          processedSmsToday: 0,
          processedSmsThisMonth: 0,
        },
      }
    }

    return {
      isActive: true,
      plan: {
        name: 'free',
        displayName: 'Free',
        deviceLimit: TIER_DEFAULTS[LicenseTier.FREE].maxTerminals,
        monthlyLimit: TIER_DEFAULTS[LicenseTier.FREE].monthlyCapturedPayments,
        webhookLimit: defaultWebhookLimit(),
      },
      usage: {
        processedSmsToday: 0,
        processedSmsThisMonth: 0,
      },
    }
  }

  async getUserLimits(userId: string) {
    const uid = Types.ObjectId.isValid(userId) ? new Types.ObjectId(userId) : null
    const subscription = uid
      ? await this.subscriptionModel
          .findOne({ user: uid, isActive: true })
          .populate('plan')
          .lean()
      : null

    const plan = (subscription?.plan as Plan | undefined) ?? null
    return {
      dailyLimit: plan?.dailyLimit ?? -1,
      monthlyLimit:
        plan?.monthlyLimit ??
        TIER_DEFAULTS[LicenseTier.FREE].monthlyCapturedPayments ??
        50,
      bulkSendLimit: plan?.bulkSendLimit ?? -1,
      deviceLimit:
        plan?.deviceLimit ?? TIER_DEFAULTS[LicenseTier.FREE].maxTerminals,
      webhookLimit: plan?.webhookLimit ?? defaultWebhookLimit(),
    }
  }

  async notifyDeviceLimitReached(
    userId: Types.ObjectId | string,
    deviceLimit: number,
    activeDeviceCount: number,
  ) {
    await this.billingNotifications.notifyOnce({
      userId,
      type: BillingNotificationType.DEVICE_LIMIT_REACHED,
      title: 'Device limit reached',
      message: `Your plan allows up to ${deviceLimit} active device(s) and you have ${activeDeviceCount}. Activate a Pro license key to add more.`,
      meta: { deviceLimit, activeDeviceCount },
      emailKey: null,
    })
  }

  async canPerformAction(
    _userId: string,
    _action: 'send_sms' | 'receive_sms' | 'bulk_send_sms',
    _value: number,
  ): Promise<{ overLimit: boolean }> {
    return { overLimit: false }
  }
}
