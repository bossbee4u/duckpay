import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common'
import { InjectModel } from '@nestjs/mongoose'
import { Model } from 'mongoose'
import { parseBootstrapAdminEmails } from '../common/brand'
import { BillingService } from '../billing/billing.service'
import {
  PlanBillingCycle,
  PlanOrderStatus,
} from '../billing/schemas/plan-order.schema'
import { LicenseTier } from '../licensing/licensing.constants'
import { LicensingService } from '../licensing/licensing.service'
import { PaymentsService } from '../payments/payments.service'
import { User, UserDocument } from '../users/schemas/user.schema'
import { UserRole } from '../users/user-roles.enum'

@Injectable()
export class AdminService {
  constructor(
    @InjectModel(User.name) private readonly userModel: Model<UserDocument>,
    private readonly billingService: BillingService,
    private readonly licensingService: LicensingService,
    private readonly paymentsService: PaymentsService,
  ) {}

  async getTelemetry() {
    const [totalUsers, adminUsers, licenses, payments] = await Promise.all([
      this.userModel.countDocuments(),
      this.userModel.countDocuments({ role: UserRole.ADMIN }),
      this.licensingService.getLicenseTelemetry(),
      this.paymentsService.getPaymentTelemetry(),
    ])
    return {
      users: { total: totalUsers, admins: adminUsers },
      licenses,
      payments,
    }
  }

  async listAdmins() {
    const dbAdmins = await this.userModel
      .find({ role: UserRole.ADMIN })
      .select('name email role emailVerifiedAt createdAt')
      .sort({ createdAt: 1 })
      .lean()
    const bootstrapEmails = [...parseBootstrapAdminEmails()]
    return {
      admins: dbAdmins,
      bootstrapEmails,
    }
  }

  async grantAdmin(email: string) {
    const normalized = email.trim().toLowerCase()
    const user = await this.userModel.findOne({ email: normalized })
    if (!user) {
      throw new NotFoundException({
        error: 'No user account found with that email',
        code: 'USER_NOT_FOUND',
      })
    }
    user.role = UserRole.ADMIN
    await user.save()
    return {
      id: user._id,
      email: user.email,
      name: user.name,
      role: user.role,
    }
  }

  async revokeAdmin(email: string, actingUserId: string) {
    const normalized = email.trim().toLowerCase()
    if (parseBootstrapAdminEmails().has(normalized)) {
      throw new BadRequestException({
        error: 'Cannot revoke a bootstrap admin configured via BOOTSTRAP_ADMIN_EMAILS',
        code: 'BOOTSTRAP_ADMIN_PROTECTED',
      })
    }
    const user = await this.userModel.findOne({ email: normalized })
    if (!user) {
      throw new NotFoundException({
        error: 'No user account found with that email',
        code: 'USER_NOT_FOUND',
      })
    }
    if (user._id.toString() === actingUserId.toString()) {
      throw new BadRequestException({
        error: 'You cannot revoke your own admin access',
        code: 'SELF_REVOKE_BLOCKED',
      })
    }
    user.role = UserRole.REGULAR
    await user.save()
    return {
      id: user._id,
      email: user.email,
      name: user.name,
      role: user.role,
    }
  }

  async assignUserPlan(
    adminId: string,
    params: { email: string; tier: LicenseTier; validityDays?: number | null },
  ) {
    const normalized = params.email?.trim().toLowerCase()
    if (!normalized) {
      throw new BadRequestException({ error: 'Email is required' })
    }
    const user = await this.userModel.findOne({ email: normalized })
    if (!user) {
      throw new NotFoundException({
        error: 'No user account found with that email',
        code: 'USER_NOT_FOUND',
      })
    }
    if (params.tier === LicenseTier.FREE) {
      const current = await this.licensingService.getEffectivePlan(user._id)
      if (current.licenseKey) {
        await this.licensingService.revokeLicense(
          current.licenseKey,
          'Downgraded to FREE by admin',
        )
      }
      return { email: user.email, tier: LicenseTier.FREE }
    }

    const minted = await this.licensingService.mintLicense({
      tier: params.tier,
      validityDays: params.validityDays ?? 30,
      createdBy: adminId,
      note: `Direct plan assignment for ${user.email}`,
    })
    const activated = await this.licensingService.activateLicense(
      user._id,
      minted.licenseKey,
    )
    return {
      email: user.email,
      tier: activated.tier,
      maxTerminals: activated.maxTerminals,
      expiresAt: activated.expiresAt,
    }
  }

  listOrders(status?: PlanOrderStatus) {
    return this.billingService.listAllOrders(status)
  }

  async approveOrder(orderId: string, adminId: string) {
    const order = await this.billingService.markOrderReviewed(
      orderId,
      adminId,
      PlanOrderStatus.APPROVED,
    )
    const validityDays =
      order.billingCycle === PlanBillingCycle.YEARLY ? 365 : 30
    const activation = await this.assignUserPlan(adminId, {
      email: order.userEmail,
      tier: order.targetTier,
      validityDays,
    })
    return { order, activation }
  }

  rejectOrder(orderId: string, adminId: string, reason?: string) {
    return this.billingService.markOrderReviewed(
      orderId,
      adminId,
      PlanOrderStatus.REJECTED,
      reason,
    )
  }

  async listUsers(search?: string) {
    const q = search?.trim()
    const filter = q
      ? {
          $or: [
            { email: { $regex: q, $options: 'i' } },
            { name: { $regex: q, $options: 'i' } },
          ],
        }
      : {}
    const users = await this.userModel
      .find(filter)
      .select('name email role emailVerifiedAt createdAt')
      .sort({ createdAt: -1 })
      .limit(100)
      .lean()

    return Promise.all(
      users.map(async (u) => {
        const plan = await this.licensingService.getEffectivePlan(u._id as any)
        return {
          id: u._id,
          name: u.name,
          email: u.email,
          role: u.role,
          tier: plan.tier,
          expiresAt: plan.expiresAt,
          createdAt: (u as any).createdAt,
        }
      }),
    )
  }
}
