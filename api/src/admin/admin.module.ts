import { Global, Module } from '@nestjs/common'
import { MongooseModule } from '@nestjs/mongoose'
import { AuthModule } from '../auth/auth.module'
import { BillingModule } from '../billing/billing.module'
import { LicensingModule } from '../licensing/licensing.module'
import { MailModule } from '../mail/mail.module'
import { PaymentsModule } from '../payments/payments.module'
import { UsersModule } from '../users/users.module'
import { AdminController } from './admin.controller'
import { AdminService } from './admin.service'
import {
  SystemSettings,
  SystemSettingsSchema,
} from './schemas/system-settings.schema'
import { SystemSettingsService } from './system-settings.service'

@Global()
@Module({
  imports: [
    MongooseModule.forFeature([
      { name: SystemSettings.name, schema: SystemSettingsSchema },
    ]),
    AuthModule,
    UsersModule,
    BillingModule,
    LicensingModule,
    MailModule,
    PaymentsModule,
  ],
  controllers: [AdminController],
  providers: [AdminService, SystemSettingsService],
  exports: [SystemSettingsService],
})
export class AdminModule {}
