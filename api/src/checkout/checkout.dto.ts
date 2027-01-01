import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsNumber,
  IsObject,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator'

export class CheckoutBrandingDto {
  @IsOptional()
  @IsString()
  @MaxLength(80)
  storeName?: string

  @IsOptional()
  @IsString()
  @MaxLength(145000)
  logoUrl?: string

  @IsOptional()
  @IsString()
  @MaxLength(120)
  email?: string

  @IsOptional()
  @IsString()
  @MaxLength(40)
  whatsapp?: string

  @IsOptional()
  @IsString()
  @MaxLength(40)
  phone?: string
}

export class CheckoutConfirmationDto {
  @IsOptional()
  @IsIn(['DUCKPAY', 'REDIRECT'])
  mode?: 'DUCKPAY' | 'REDIRECT'

  @IsOptional()
  @IsString()
  @MaxLength(500)
  customUrl?: string
}

export class MerchantWalletDto {
  @IsOptional()
  @IsString()
  @MaxLength(64)
  id?: string

  @IsString()
  @MaxLength(40)
  provider: string

  @IsOptional()
  @IsString()
  @MaxLength(60)
  label?: string

  @IsOptional()
  @IsString()
  @MaxLength(10)
  currency?: string

  @IsString()
  @MaxLength(100)
  accountTitle: string

  @IsString()
  @MaxLength(120)
  accountNumber: string

  @IsOptional()
  @IsString()
  @MaxLength(60)
  iban?: string

  @IsOptional()
  @IsString()
  @MaxLength(200)
  instructions?: string

  @IsOptional()
  @IsBoolean()
  enabled?: boolean

  @IsOptional()
  @IsInt()
  @Min(0)
  sortOrder?: number
}

export class UpdateCheckoutConfigDto {
  @IsOptional()
  @IsObject()
  branding?: CheckoutBrandingDto

  @IsOptional()
  @IsObject()
  confirmation?: CheckoutConfirmationDto

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(30)
  wallets?: MerchantWalletDto[]
}

export class CreateCheckoutSessionDto {
  @IsNumber()
  @Min(1)
  @Max(100000000)
  amount: number

  @IsOptional()
  @IsString()
  @MaxLength(10)
  currency?: string

  @IsOptional()
  @IsString()
  @MaxLength(80)
  orderId?: string

  @IsOptional()
  @IsString()
  @MaxLength(200)
  description?: string

  @IsOptional()
  @IsString()
  @MaxLength(100)
  customerName?: string

  @IsOptional()
  @IsObject()
  metadata?: Record<string, string>

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(24)
  allowedWalletProviders?: string[]

  @IsOptional()
  @IsString()
  @MaxLength(500)
  successUrl?: string

  @IsOptional()
  @IsString()
  @MaxLength(500)
  cancelUrl?: string

  @IsOptional()
  @IsInt()
  @Min(5)
  @Max(10080)
  expiresInMinutes?: number
}

export class VerifyCheckoutSessionDto {
  @IsString()
  @MaxLength(40)
  provider: string

  @IsOptional()
  @IsIn(['transaction_id', 'sender_name'])
  mode?: 'transaction_id' | 'sender_name'

  @IsOptional()
  @IsString()
  @MaxLength(120)
  transactionId?: string

  @IsOptional()
  @IsString()
  @MaxLength(120)
  senderName?: string
}
