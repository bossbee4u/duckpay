import {
  IsArray,
  IsBoolean,
  IsDateString,
  IsIn,
  IsNumber,
  IsObject,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator'
import { PaymentTransactionStatus } from './parser-engine'

export class IngestPaymentDto {
  @IsString()
  @MaxLength(120)
  deviceId: string

  @IsString()
  @MaxLength(160)
  packageName: string

  @IsOptional()
  @IsString()
  @MaxLength(60)
  provider?: string

  @IsOptional()
  @IsString()
  @MaxLength(300)
  title?: string

  @IsString()
  @MaxLength(2000)
  text: string

  @IsOptional()
  @IsNumber()
  @Min(0.01)
  amount?: number

  @IsOptional()
  @IsString()
  @MaxLength(80)
  transactionId?: string

  @IsOptional()
  @IsString()
  @MaxLength(120)
  senderName?: string

  @IsOptional()
  @IsDateString()
  postedAt?: string

  @IsOptional()
  @IsIn([
    PaymentTransactionStatus.PARSED,
    PaymentTransactionStatus.NEEDS_CLOUD_PARSE,
  ])
  clientStatus?: PaymentTransactionStatus
}

export class VerifyPaymentDto {
  @IsString()
  @MaxLength(120)
  transactionId: string

  @IsOptional()
  @IsString()
  @MaxLength(60)
  provider?: string

  @IsOptional()
  @IsNumber()
  @Min(0.01)
  amount?: number

  @IsOptional()
  @IsString()
  @MaxLength(120)
  orderId?: string

  @IsOptional()
  @IsObject()
  meta?: Record<string, any>
}

export class PaymentHeartbeatDto {
  @IsString()
  @MaxLength(120)
  deviceId: string

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(100)
  batteryLevel?: number

  @IsOptional()
  @IsString()
  @MaxLength(80)
  appVersionName?: string

  @IsOptional()
  @IsBoolean()
  notificationAccessGranted?: boolean
}

export class UpsertParserRuleDto {
  @IsString()
  @MaxLength(80)
  displayName: string

  @IsString()
  @MaxLength(160)
  packageName: string

  @IsArray()
  @IsString({ each: true })
  amountPatterns: string[]

  @IsArray()
  @IsString({ each: true })
  txIdPatterns: string[]

  @IsArray()
  @IsString({ each: true })
  senderPatterns: string[]

  @IsOptional()
  @IsBoolean()
  enabled?: boolean

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(1000)
  priority?: number
}
