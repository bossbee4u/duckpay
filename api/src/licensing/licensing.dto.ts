import { IsOptional, IsString, MaxLength, MinLength } from 'class-validator'

export class ActivateLicenseDto {
  @IsString()
  @MinLength(10)
  @MaxLength(40)
  licenseKey: string

  @IsOptional()
  @IsString()
  @MaxLength(120)
  businessName?: string
}

export class RotateMerchantApiKeyDto {
  @IsOptional()
  @IsString()
  @MaxLength(80)
  label?: string
}
