import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose'
import { Document, Types } from 'mongoose'
import { ConfirmationMode } from './store-checkout-config.schema'

export type StoreCheckoutSessionDocument = StoreCheckoutSession & Document

export type CheckoutSessionSource = 'API' | 'PAYMENT_LINK'
export type CheckoutSessionStatus = 'PENDING' | 'PAID' | 'EXPIRED' | 'CANCELLED'

@Schema({ collection: 'store_checkout_sessions', timestamps: true })
export class StoreCheckoutSession {
  @Prop({ required: true, unique: true })
  sessionId: string

  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  user: Types.ObjectId

  @Prop({ required: true, enum: ['API', 'PAYMENT_LINK'], default: 'API' })
  source: CheckoutSessionSource

  @Prop({
    required: true,
    enum: ['PENDING', 'PAID', 'EXPIRED', 'CANCELLED'],
    default: 'PENDING',
  })
  status: CheckoutSessionStatus

  @Prop({ required: true })
  amount: number

  @Prop({ required: true, default: 'PKR' })
  currency: string

  @Prop({ type: String, default: null })
  orderId: string | null

  @Prop({ type: String, default: null })
  description: string | null

  @Prop({ type: String, default: null })
  customerName: string | null

  @Prop({ type: Object, default: {} })
  metadata: Record<string, string>

  @Prop({ type: [String], default: [] })
  allowedWalletProviders: string[]

  @Prop({ required: true, enum: ['DUCKPAY', 'REDIRECT'], default: 'DUCKPAY' })
  confirmationMode: ConfirmationMode

  @Prop({ type: String, default: null })
  successUrl: string | null

  @Prop({ type: String, default: null })
  cancelUrl: string | null

  @Prop({ type: String, default: null })
  idempotencyKey: string | null

  @Prop({ type: Date, required: true })
  expiresAt: Date

  @Prop({ type: Number, default: 0 })
  verifyAttempts: number

  @Prop({ type: String, default: null })
  matchedTxDocId: string | null

  @Prop({ type: String, default: null })
  matchedProvider: string | null

  @Prop({ type: String, default: null })
  matchedTransactionId: string | null

  @Prop({ type: String, default: null })
  matchedSenderName: string | null

  @Prop({ type: Date, default: null })
  paidAt: Date | null

  createdAt?: Date
  updatedAt?: Date
}

export const StoreCheckoutSessionSchema =
  SchemaFactory.createForClass(StoreCheckoutSession)

StoreCheckoutSessionSchema.index({ user: 1, createdAt: -1 })
StoreCheckoutSessionSchema.index(
  { user: 1, matchedTxDocId: 1 },
  {
    unique: true,
    partialFilterExpression: { matchedTxDocId: { $type: 'string' } },
  },
)
StoreCheckoutSessionSchema.index(
  { user: 1, idempotencyKey: 1 },
  {
    unique: true,
    partialFilterExpression: { idempotencyKey: { $type: 'string' } },
  },
)
// Auto-delete expired unpaid payment links via MongoDB TTL monitor while
// keeping PAID payment links (and their receipts) intact.
StoreCheckoutSessionSchema.index(
  { expiresAt: 1 },
  {
    expireAfterSeconds: 0,
    partialFilterExpression: {
      source: 'PAYMENT_LINK',
      status: { $in: ['PENDING', 'EXPIRED'] },
    },
  },
)
