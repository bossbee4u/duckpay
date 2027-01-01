import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose'
import { Document, Types } from 'mongoose'

export type StoreCheckoutConfigDocument = StoreCheckoutConfig & Document

export type ConfirmationMode = 'DUCKPAY' | 'REDIRECT'

export interface StoredCheckoutBranding {
  storeName: string
  logoUrl: string
  email: string
  whatsapp: string
  phone: string
}

export interface StoredCheckoutConfirmation {
  mode: ConfirmationMode
  customUrl: string
}

export interface StoredMerchantWallet {
  id: string
  provider: string
  label: string
  currency: string
  accountTitle: string
  accountNumber: string
  iban?: string
  instructions?: string
  enabled: boolean
  sortOrder: number
}

@Schema({ collection: 'store_checkout_configs', timestamps: true })
export class StoreCheckoutConfig {
  @Prop({ type: Types.ObjectId, ref: 'User', required: true, unique: true })
  user: Types.ObjectId

  @Prop({
    type: Object,
    default: () => ({
      storeName: '',
      logoUrl: '',
      email: '',
      whatsapp: '',
      phone: '',
    }),
  })
  branding: StoredCheckoutBranding

  @Prop({
    type: Object,
    default: () => ({
      mode: 'DUCKPAY',
      customUrl: '',
    }),
  })
  confirmation: StoredCheckoutConfirmation

  @Prop({ type: [Object], default: [] })
  wallets: StoredMerchantWallet[]
}

export const StoreCheckoutConfigSchema =
  SchemaFactory.createForClass(StoreCheckoutConfig)
