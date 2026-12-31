import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common'
import { InjectModel } from '@nestjs/mongoose'
import { Model, Types } from 'mongoose'
import { Plan, PlanDocument } from './schemas/plan.schema'
import {
  PlanBillingCycle,
  PlanOrder,
  PlanOrderDocument,
  PlanOrderStatus,
} from './schemas/plan-order.schema'
import {
  PLAN_CATALOG,
  getPaymentInstructions,
} from './plan-catalog'
import {
  Subscription,
  SubscriptionDocument,
} from './schemas/subscription.schema'
import {
  BillingNotificationsService,
  BillingNotificationType,
} from './billing-notifications.service'
import {
  LicenseStatus,
  LicenseTier,
  TIER_DEFAULTS,
} from '../licensing/licensing.constants'
import {
  License,
  LicenseDocument,
} from '../licensing/schemas/license.schema'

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
    @InjectModel(License.name)
    private readonly licenseModel?: Model<LicenseDocument>,
    @InjectModel(PlanOrder.name)
    private readonly planOrderModel?: Model<PlanOrderDocument>,
  ) {}

  private async resolveActiveTier(uid: Types.ObjectId | null): Promise<LicenseTier> {
    if (!uid || !this.licenseModel) return LicenseTier.FREE
    const active = await this.licenseModel
      .findOne({
        claimedBy: uid,
        status: LicenseStatus.ACTIVE,
        $or: [{ expiresAt: null }, { expiresAt: { $gt: new Date() } }],
      })
      .sort({ activatedAt: -1 })
      .lean()
    return (active?.tier as LicenseTier | undefined) ?? LicenseTier.FREE
  }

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

    const uid = Types.ObjectId.isValid(user?._id)
      ? new Types.ObjectId(user._id)
      : null
    const tier = await this.resolveActiveTier(uid)
    const defaults = TIER_DEFAULTS[tier] ?? TIER_DEFAULTS[LicenseTier.FREE]

    return {
      isActive: true,
      plan: {
        name: tier.toLowerCase(),
        displayName: tier.charAt(0) + tier.slice(1).toLowerCase(),
        deviceLimit: defaults.maxTerminals,
        monthlyLimit: defaults.monthlyCapturedPayments ?? -1,
        webhookLimit: defaultWebhookLimit(),
      },
      usage: {
        processedSmsToday: 0,
        processedSmsThisMonth: 0,
        deviceLimit: defaults.maxTerminals,
        webhookLimit: defaultWebhookLimit(),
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

    const tier = await this.resolveActiveTier(uid)
    const defaults = TIER_DEFAULTS[tier] ?? TIER_DEFAULTS[LicenseTier.FREE]
    const plan = (subscription?.plan as Plan | undefined) ?? null
    return {
      dailyLimit: plan?.dailyLimit ?? -1,
      monthlyLimit:
        plan?.monthlyLimit ??
        defaults.monthlyCapturedPayments ??
        -1,
      bulkSendLimit: plan?.bulkSendLimit ?? -1,
      deviceLimit: plan?.deviceLimit ?? defaults.maxTerminals,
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

  getCatalog() {
    return {
      plans: PLAN_CATALOG,
      payment: getPaymentInstructions(),
    }
  }

  async createOrder(
    user: { _id: Types.ObjectId | string; email?: string },
    input: {
      targetTier: LicenseTier
      billingCycle?: PlanBillingCycle
      paymentMethod: string
      transactionId: string
      senderName: string
      note?: string
    },
  ) {
    if (!this.planOrderModel) {
      throw new BadRequestException({ error: 'Orders store unavailable' })
    }
    const tier = input.targetTier
    if (![LicenseTier.STARTER, LicenseTier.PRO, LicenseTier.ENTERPRISE].includes(tier)) {
      throw new BadRequestException({ error: 'Select a valid paid plan (STARTER, PRO, or ENTERPRISE)' })
    }
    const billingCycle =
      input.billingCycle === PlanBillingCycle.YEARLY
        ? PlanBillingCycle.YEARLY
        : PlanBillingCycle.MONTHLY
    const paymentMethod = input.paymentMethod?.trim().toLowerCase()
    if (!['easypaisa', 'jazzcash', 'sadapay', 'nayapay', 'bank'].includes(paymentMethod)) {
      throw new BadRequestException({ error: 'Invalid payment method' })
    }
    const transactionId = input.transactionId?.trim().toUpperCase()
    if (!transactionId || transactionId.length < 4) {
      throw new BadRequestException({ error: 'Enter a valid transaction ID' })
    }
    const senderName = input.senderName?.trim()
    if (!senderName || senderName.length < 2) {
      throw new BadRequestException({ error: 'Enter the sender account name' })
    }

    const dup = await this.planOrderModel.findOne({
      transactionId,
      status: { $in: [PlanOrderStatus.PENDING, PlanOrderStatus.APPROVED] },
    })
    if (dup) {
      throw new ConflictException({
        error: 'This transaction ID has already been submitted.',
        code: 'DUPLICATE_TX_ID',
      })
    }

    const catalogItem = PLAN_CATALOG.find((p) => p.tier === tier)!
    const amountPkr =
      billingCycle === PlanBillingCycle.YEARLY
        ? catalogItem.yearlyPricePkr
        : catalogItem.monthlyPricePkr

    const order = await this.planOrderModel.create({
      user: new Types.ObjectId(user._id),
      userEmail: (user.email ?? '').trim().toLowerCase(),
      targetTier: tier,
      billingCycle,
      amountPkr,
      paymentMethod,
      transactionId,
      senderName,
      note: input.note?.trim() || null,
      status: PlanOrderStatus.PENDING,
    })

    return order
  }

  async listUserOrders(userId: Types.ObjectId | string) {
    if (!this.planOrderModel) return []
    return this.planOrderModel
      .find({ user: new Types.ObjectId(userId) })
      .sort({ createdAt: -1 })
      .limit(50)
      .lean()
  }

  async listAllOrders(status?: PlanOrderStatus) {
    if (!this.planOrderModel) return []
    const filter = status ? { status } : {}
    return this.planOrderModel
      .find(filter)
      .sort({ createdAt: -1 })
      .limit(100)
      .lean()
  }

  async markOrderReviewed(
    orderId: string,
    adminId: Types.ObjectId | string,
    status: PlanOrderStatus.APPROVED | PlanOrderStatus.REJECTED,
    rejectionReason?: string,
  ) {
    if (!this.planOrderModel || !Types.ObjectId.isValid(orderId)) {
      throw new NotFoundException({ error: 'Order not found' })
    }
    const order = await this.planOrderModel.findById(orderId)
    if (!order) {
      throw new NotFoundException({ error: 'Order not found' })
    }
    if (order.status !== PlanOrderStatus.PENDING) {
      throw new ConflictException({ error: `Order is already ${order.status}` })
    }
    order.status = status
    order.reviewedBy = new Types.ObjectId(adminId)
    order.reviewedAt = new Date()
    order.rejectionReason =
      status === PlanOrderStatus.REJECTED ? rejectionReason?.trim() || 'Payment could not be verified' : null
    await order.save()
    return order
  }
}
