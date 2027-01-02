import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose'
import { Document, SchemaTypes, Types } from 'mongoose'
import { User } from '../../users/schemas/user.schema'
import { PaymentTransactionStatus } from '../parser-engine'

export type PaymentTransactionDocument = PaymentTransaction & Document

@Schema({ timestamps: true, collection: 'payment_transactions' })
export class PaymentTransaction {
  _id?: Types.ObjectId

  @Prop({ type: SchemaTypes.ObjectId, ref: User.name, required: true })
  user: Types.ObjectId

  @Prop({ type: String, required: true, trim: true })
  deviceId: string

  @Prop({ type: String, required: true, trim: true, maxlength: 120 })
  txDocId: string

  @Prop({ type: String, required: true, lowercase: true, trim: true })
  provider: string

  @Prop({ type: String, required: true, lowercase: true, trim: true })
  packageName: string

  @Prop({ type: Number, default: null })
  amount?: number | null

  @Prop({ type: String, default: 'PKR', uppercase: true })
  currency: string

  @Prop({ type: String, required: true, trim: true })
  transactionId: string

  @Prop({ type: String, default: null, trim: true })
  senderName?: string | null

  @Prop({ type: String, default: '', maxlength: 300 })
  rawTitle: string

  @Prop({ type: String, default: '', maxlength: 2000 })
  rawText: string

  @Prop({
    type: String,
    enum: Object.values(PaymentTransactionStatus),
    required: true,
    default: PaymentTransactionStatus.NEEDS_CLOUD_PARSE,
  })
  status: PaymentTransactionStatus

  @Prop({ type: Date, required: true, default: () => new Date() })
  postedAt: Date

  @Prop({ type: Date, default: null })
  claimedAt?: Date | null

  @Prop({ type: String, default: null, maxlength: 120 })
  claimedByOrderId?: string | null

  @Prop({ type: Object, default: null })
  claimedMeta?: Record<string, any> | null

  @Prop({ type: Date, default: null })
  webhookDispatchedAt?: Date | null

  @Prop({ type: String, default: null, maxlength: 24 })
  parseSource?: 'RULE' | 'AI_CLOUD' | 'CLIENT' | 'MANUAL' | null

  @Prop({ type: Boolean, default: false })
  isTest?: boolean

  @Prop({ type: Date, default: null })
  expiresAt?: Date | null

  createdAt?: Date
  updatedAt?: Date
}

export const PaymentTransactionSchema =
  SchemaFactory.createForClass(PaymentTransaction)

PaymentTransactionSchema.index({ user: 1, txDocId: 1 }, { unique: true })
PaymentTransactionSchema.index({ user: 1, createdAt: -1 })
PaymentTransactionSchema.index({ user: 1, transactionId: 1 })
PaymentTransactionSchema.index({ user: 1, status: 1, claimedAt: -1 })
PaymentTransactionSchema.index({ status: 1, createdAt: -1 })
PaymentTransactionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 })
