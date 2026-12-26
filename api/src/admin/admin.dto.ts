import {
  IsEmail,
  IsEnum,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator'
import { LicenseTier } from '../licensing/licensing.constants'

export class MintLicenseDto {
  @IsEnum(LicenseTier)
  tier: LicenseTier

  @IsNumber()
  @Min(1)
  @Max(3650)
  validityDays: number

  @IsOptional()
  @IsNumber()
  @Min(1)
  @Max(100)
  maxTerminals?: number

  @IsOptional()
  @IsString()
  @MaxLength(200)
  note?: string
}

export class ExtendLicenseDto {
  @IsNumber()
  @Min(1)
  @Max(3650)
  days: number
}

export class UnbindLicenseDeviceDto {
  @IsOptional()
  @IsString()
  @MaxLength(120)
  deviceId?: string
}

export class RevokeLicenseDto {
  @IsOptional()
  @IsString()
  @MaxLength(200)
  reason?: string
}

export class AdminEmailDto {
  @IsEmail()
  email: string
}
