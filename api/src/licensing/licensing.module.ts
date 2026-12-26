import { Module } from '@nestjs/common'
import { MongooseModule } from '@nestjs/mongoose'
import { AuthModule } from '../auth/auth.module'
import { UsersModule } from '../users/users.module'
import { License, LicenseSchema } from './schemas/license.schema'
import {
  MerchantApiKey,
  MerchantApiKeySchema,
} from './schemas/merchant-api-key.schema'
import { LicensingService } from './licensing.service'
import { LicensingController } from './licensing.controller'
import { MerchantApiKeyGuard } from './guards/merchant-api-key.guard'
import { DeviceIngestGuard } from './guards/device-ingest.guard'

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: License.name, schema: LicenseSchema },
      { name: MerchantApiKey.name, schema: MerchantApiKeySchema },
    ]),
    AuthModule,
    UsersModule,
  ],
  controllers: [LicensingController],
  providers: [LicensingService, MerchantApiKeyGuard, DeviceIngestGuard],
  exports: [
    MongooseModule,
    LicensingService,
    MerchantApiKeyGuard,
    DeviceIngestGuard,
  ],
})
export class LicensingModule {}
