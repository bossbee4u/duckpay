import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose'
import { Document, Types } from 'mongoose'
import { LicenseTier } from '../../licensing/licensing.constants'

export type PlanOrderDocument = PlanOrder & Document

export enum PlanOrderStatus {
  PENDING = 'PENDING',
  APPROVED = 'APPROVED',
  REJECTED = 'REJECTED',
}

export enum PlanBillingCycle {
  MONTHLY = 'monthly',
  YEARLY = 'yearly',
}

@Schema({ collection: 'plan_orders', timestamps: true })
export class PlanOrder {
  @Prop({ type: Types.ObjectId, ref: 'User', required: true, index: true })
  user: Types.ObjectId

  @Prop({ required: true, trim: true, lowercase: true })
  userEmail: string

  @Prop({ type: String, enum: LicenseTier, required: true })
  targetTier: LicenseTier

  @Prop({
    type: String,
    enum: PlanBillingCycle,
    default: PlanBillingCycle.MONTHLY,
  })
  billingCycle: PlanBillingCycle

  @Prop({ required: true })
  amountPkr: number

  @Prop({ required: true, trim: true, lowercase: true })
  paymentMethod: string

  @Prop({ required: true, trim: true, uppercase: true })
  transactionId: string

  @Prop({ required: true, trim: true })
  senderName: string

  @Prop({ type: String, default: null, trim: true })
  note: string | null

  @Prop({
    type: String,
    enum: PlanOrderStatus,
    default: PlanOrderStatus.PENDING,
    index: true,
  })
  status: PlanOrderStatus

  @Prop({ type: Types.ObjectId, ref: 'User', default: null })
  reviewedBy: Types.ObjectId | null

  @Prop({ type: Date, default: null })
  reviewedAt: Date | null

  @Prop({ type: String, default: null })
  rejectionReason: string | null

  createdAt?: Date
  updatedAt?: Date
}

export const PlanOrderSchema = SchemaFactory.createForClass(PlanOrder)
