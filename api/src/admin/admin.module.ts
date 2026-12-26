import { Module } from '@nestjs/common'
import { AuthModule } from '../auth/auth.module'
import { LicensingModule } from '../licensing/licensing.module'
import { PaymentsModule } from '../payments/payments.module'
import { UsersModule } from '../users/users.module'
import { AdminController } from './admin.controller'
import { AdminService } from './admin.service'

@Module({
  imports: [AuthModule, UsersModule, LicensingModule, PaymentsModule],
  controllers: [AdminController],
  providers: [AdminService],
})
export class AdminModule {}
