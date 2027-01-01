import { Module } from '@nestjs/common'
import { MongooseModule } from '@nestjs/mongoose'
import { AuthModule } from '../auth/auth.module'
import { UsersModule } from '../users/users.module'
import { Device, DeviceSchema } from '../gateway/schemas/device.schema'
import { LicensingModule } from '../licensing/licensing.module'
import { WebhookModule } from '../webhook/webhook.module'
import { ParserRule, ParserRuleSchema } from './schemas/parser-rule.schema'
import {
  PaymentTransaction,
  PaymentTransactionSchema,
} from './schemas/payment-transaction.schema'
import { PaymentsController } from './payments.controller'
import { PaymentsService } from './payments.service'
import { CloudParserService } from './cloud-parser.service'

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: PaymentTransaction.name, schema: PaymentTransactionSchema },
      { name: ParserRule.name, schema: ParserRuleSchema },
      { name: Device.name, schema: DeviceSchema },
    ]),
    AuthModule,
    UsersModule,
    LicensingModule,
    WebhookModule,
  ],
  controllers: [PaymentsController],
  providers: [PaymentsService, CloudParserService],
  exports: [MongooseModule, PaymentsService, CloudParserService],
})
export class PaymentsModule {}
