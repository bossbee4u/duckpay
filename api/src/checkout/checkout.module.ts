import { Module } from '@nestjs/common'
import { MongooseModule } from '@nestjs/mongoose'
import { AuthModule } from '../auth/auth.module'
import { LicensingModule } from '../licensing/licensing.module'
import { PaymentsModule } from '../payments/payments.module'
import { UsersModule } from '../users/users.module'
import { WebhookModule } from '../webhook/webhook.module'
import { CheckoutController } from './checkout.controller'
import { CheckoutService } from './checkout.service'
import { StoreOrUserAuthGuard } from './guards/store-or-user-auth.guard'
import {
  StoreCheckoutSession,
  StoreCheckoutSessionSchema,
} from './schemas/checkout-session.schema'
import {
  StoreCheckoutConfig,
  StoreCheckoutConfigSchema,
} from './schemas/store-checkout-config.schema'

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: StoreCheckoutConfig.name, schema: StoreCheckoutConfigSchema },
      { name: StoreCheckoutSession.name, schema: StoreCheckoutSessionSchema },
    ]),
    AuthModule,
    UsersModule,
    LicensingModule,
    PaymentsModule,
    WebhookModule,
  ],
  controllers: [CheckoutController],
  providers: [CheckoutService, StoreOrUserAuthGuard],
  exports: [CheckoutService],
})
export class CheckoutModule {}
