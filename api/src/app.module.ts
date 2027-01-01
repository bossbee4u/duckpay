import { Module } from '@nestjs/common'
import { MongooseModule } from '@nestjs/mongoose'
import { GatewayModule } from './gateway/gateway.module'
import { AuthModule } from './auth/auth.module'
import { UsersModule } from './users/users.module'
import { ThrottlerModule } from '@nestjs/throttler'
import { APP_GUARD } from '@nestjs/core/constants'
import { WebhookModule } from './webhook/webhook.module'
import {
  IP_THROTTLE_LIMIT,
  IP_THROTTLE_TTL_MS,
  ThrottlerByIpGuard,
} from './auth/guards/throttle-by-ip.guard'
import { ScheduleModule } from '@nestjs/schedule'
import { BillingModule } from './billing/billing.module'
import { ConfigModule, ConfigService } from '@nestjs/config'
import { BullModule } from '@nestjs/bull'
import { SupportModule } from './support/support.module'
import { AnalyticsModule } from './analytics/analytics.module'
import { NotificationsModule } from './notifications/notifications.module'
import { EventEmitterModule } from '@nestjs/event-emitter'
import { HealthModule } from './health/health.module'
import { DeviceLinksModule } from './device-links/device-links.module'
import { LicensingModule } from './licensing/licensing.module'
import { PaymentsModule } from './payments/payments.module'
import { AdminModule } from './admin/admin.module'
import { CheckoutModule } from './checkout/checkout.module'

@Module({
  imports: [
    MongooseModule.forRoot(process.env.MONGO_URI),
    ConfigModule.forRoot({
      isGlobal: true,
    }),
    EventEmitterModule.forRoot(),
    ThrottlerModule.forRoot([
      {
        ttl: IP_THROTTLE_TTL_MS,
        limit: IP_THROTTLE_LIMIT,
      },
    ]),
    ScheduleModule.forRoot(),
    BullModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: async (configService: ConfigService) => {
        const redisUrl = configService.get<string>('REDIS_URL')?.trim()
        if (!redisUrl) {
          return { redis: undefined }
        }
        try {
          const parsed = new URL(redisUrl)
          const db = parsed.pathname?.slice(1)
          return {
            redis: {
              host: parsed.hostname,
              port: Number(parsed.port) || 6379,
              username: parsed.username ? decodeURIComponent(parsed.username) : undefined,
              password: parsed.password ? decodeURIComponent(parsed.password) : undefined,
              ...(db && /^\d+$/.test(db) ? { db: Number(db) } : {}),
              ...(parsed.protocol === 'rediss:' ? { tls: {} } : {}),
            },
          }
        } catch {
          return { redis: redisUrl }
        }
      },
    }),
    AuthModule,
    UsersModule,
    GatewayModule,
    WebhookModule,
    BillingModule,
    SupportModule,
    AnalyticsModule,
    NotificationsModule,
    HealthModule,
    DeviceLinksModule,
    LicensingModule,
    PaymentsModule,
    AdminModule,
    CheckoutModule,
  ],
  controllers: [],
  providers: [
    {
      provide: APP_GUARD,
      useClass: ThrottlerByIpGuard,
    },
  ],
})
export class AppModule {}