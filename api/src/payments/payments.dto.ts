import {
  IsArray,
  IsBoolean,
  IsDateString,
  IsIn,
  IsNumber,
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
  @MaxLength(10)
  currency?: string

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
  @IsOptional()
  @IsString()
  @MaxLength(120)
  transactionId?: string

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
  senderName?: string

  /** ISO date/time reference (used with windowMinutes if from/to omitted) */
  @IsOptional()
  @IsDateString()
  date?: string

  @IsOptional()
  @IsDateString()
  from?: string

  @IsOptional()
  @IsDateString()
  to?: string

  /** Symmetric tolerance around `date` in minutes (default 60, max 1440) */
  @IsOptional()
  @IsNumber()
  @Min(1)
  @Max(1440)
  windowMinutes?: number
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

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  packageNames?: string[]

  @IsOptional()
  @IsString()
  @MaxLength(16)
  region?: string

  @IsOptional()
  @IsString()
  @MaxLength(10)
  defaultCurrency?: string

  @IsArray()
  @IsString({ each: true })
  amountPatterns: string[]

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  currencyPatterns?: string[]

  @IsArray()
  @IsString({ each: true })
  txIdPatterns: string[]

  @IsArray()
  @IsString({ each: true })
  senderPatterns: string[]

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  incomingPatterns?: string[]

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  ignorePatterns?: string[]

  @IsOptional()
  @IsBoolean()
  enabled?: boolean

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(1000)
  priority?: number
}

export class TestParserRuleDto {
  @IsString()
  @MaxLength(160)
  packageName: string

  @IsOptional()
  @IsString()
  @MaxLength(300)
  title?: string

  @IsString()
  @MaxLength(2000)
  text: string

  @IsOptional()
  @IsString()
  @MaxLength(60)
  provider?: string

  /** Optional draft rule override to test before saving */
  @IsOptional()
  draftRule?: UpsertParserRuleDto & { provider?: string }
}

export class ReparseTransactionsDto {
  @IsOptional()
  @IsString()
  @MaxLength(160)
  packageName?: string

  @IsOptional()
  @IsString()
  @MaxLength(60)
  provider?: string

  @IsOptional()
  @IsNumber()
  @Min(1)
  @Max(500)
  limit?: number
}
