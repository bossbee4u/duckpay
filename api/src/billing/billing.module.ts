import { Module, forwardRef } from '@nestjs/common'
import { BullModule } from '@nestjs/bull'
import { MongooseModule } from '@nestjs/mongoose'
import { AuthModule } from '../auth/auth.module'
import { MailModule } from '../mail/mail.module'
import { UsersModule } from '../users/users.module'
import { SentEmail, SentEmailSchema } from '../mail/schemas/sent-email.schema'
import { BillingController } from './billing.controller'
import { BillingNotificationsService } from './billing-notifications.service'
import { BillingService } from './billing.service'
import { BillingNotificationsProcessor } from './queue/billing-notifications.processor'
import {
  BillingNotification,
  BillingNotificationSchema,
} from './schemas/billing-notification.schema'
import {
  BillingSetting,
  BillingSettingSchema,
} from './schemas/billing-setting.schema'
import {
  CheckoutAttempt,
  CheckoutAttemptSchema,
} from './schemas/checkout-attempt.schema'
import {
  CheckoutSession,
  CheckoutSessionSchema,
} from './schemas/checkout-session.schema'
import { Plan, PlanSchema } from './schemas/plan.schema'
import {
  Subscription,
  SubscriptionSchema,
} from './schemas/subscription.schema'
import {
  License,
  LicenseSchema,
} from '../licensing/schemas/license.schema'
import {
  PlanOrder,
  PlanOrderSchema,
} from './schemas/plan-order.schema'

@Module({
  imports: [
    BullModule.registerQueue({
      name: 'billing-notifications',
      defaultJobOptions: {
        attempts: 2,
        backoff: {
          type: 'exponential',
          delay: 1000,
        },
        removeOnComplete: { age: 24 * 3600 },
        removeOnFail: { age: 72 * 3600 },
      },
    }),
    MongooseModule.forFeature([
      { name: Plan.name, schema: PlanSchema },
      { name: Subscription.name, schema: SubscriptionSchema },
      { name: CheckoutSession.name, schema: CheckoutSessionSchema },
      { name: CheckoutAttempt.name, schema: CheckoutAttemptSchema },
      { name: BillingNotification.name, schema: BillingNotificationSchema },
      { name: SentEmail.name, schema: SentEmailSchema },
      { name: BillingSetting.name, schema: BillingSettingSchema },
      { name: License.name, schema: LicenseSchema },
      { name: PlanOrder.name, schema: PlanOrderSchema },
    ]),
    forwardRef(() => AuthModule),
    forwardRef(() => UsersModule),
    MailModule,
  ],
  controllers: [BillingController],
  providers: [
    BillingService,
    BillingNotificationsService,
    BillingNotificationsProcessor,
  ],
  exports: [BillingService, BillingNotificationsService],
})
export class BillingModule {}
