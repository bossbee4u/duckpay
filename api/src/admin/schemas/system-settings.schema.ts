import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose'
import { Document } from 'mongoose'
import { LicenseTier } from '../../licensing/licensing.constants'

export type SystemSettingsDocument = SystemSettings & Document

export interface StoredPlanConfig {
  tier: LicenseTier
  name: string
  tagline: string
  popular: boolean
  monthlyPricePkr: number
  yearlyPricePkr: number
  maxDevices: number
  monthlyTransactions: number
  apiRequestsPerMinute: number
  supportLabel: string
  hmacWebhooks: boolean
  features?: string[]
}

export interface StoredPaymentMethod {
  id: string
  label: string
  accountTitle: string
  number: string
  note?: string
  enabled: boolean
}

export interface StoredAppUpdate {
  versionCode: number
  versionName: string
  apkUrl: string
  releaseNotes: string
  forceUpdate: boolean
}

export interface StoredCheckoutFooter {
  text: string
  url: string
}

@Schema({ collection: 'system_settings', timestamps: true })
export class SystemSettings {
  @Prop({ required: true, unique: true, default: 'global' })
  key: string

  @Prop({ type: [Object], default: [] })
  plans: StoredPlanConfig[]

  @Prop({ type: [Object], default: [] })
  paymentMethods: StoredPaymentMethod[]

  @Prop({ type: Object, default: {} })
  appUpdate: StoredAppUpdate

  @Prop({ type: Object, default: {} })
  checkoutFooter: StoredCheckoutFooter
}

export const SystemSettingsSchema = SchemaFactory.createForClass(SystemSettings)
