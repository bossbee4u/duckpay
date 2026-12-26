import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose'
import { Document, SchemaTypes, Types } from 'mongoose'
import { User } from '../../users/schemas/user.schema'
import { LicenseStatus, LicenseTier } from '../licensing.constants'

export type LicenseDocument = License & Document

@Schema({ timestamps: true, collection: 'licenses' })
export class License {
  _id?: Types.ObjectId

  @Prop({ type: String, required: true, unique: true, uppercase: true, trim: true })
  licenseKey: string

  @Prop({
    type: String,
    enum: Object.values(LicenseTier),
    required: true,
    default: LicenseTier.PRO,
  })
  tier: LicenseTier

  @Prop({
    type: String,
    enum: Object.values(LicenseStatus),
    required: true,
    default: LicenseStatus.UNCLAIMED,
  })
  status: LicenseStatus

  @Prop({ type: Number, required: true, min: 1, max: 3650 })
  validityDays: number

  @Prop({ type: Number, required: true, min: 1, max: 100 })
  maxTerminals: number

  @Prop({ type: String, trim: true, maxlength: 200 })
  note?: string

  @Prop({ type: String, trim: true, maxlength: 120 })
  businessName?: string

  @Prop({ type: SchemaTypes.ObjectId, ref: User.name, default: null })
  claimedBy?: Types.ObjectId | null

  @Prop({ type: Date, default: null })
  claimedAt?: Date | null

  @Prop({ type: Date, default: null })
  expiresAt?: Date | null

  @Prop({ type: [String], default: [] })
  boundDeviceIds: string[]

  @Prop({ type: Date, default: null })
  revokedAt?: Date | null

  @Prop({ type: String, maxlength: 200 })
  revokedReason?: string

  @Prop({ type: SchemaTypes.ObjectId, ref: User.name, required: true })
  createdBy: Types.ObjectId

  createdAt?: Date
  updatedAt?: Date
}

export const LicenseSchema = SchemaFactory.createForClass(License)

LicenseSchema.index({ claimedBy: 1, status: 1 })
LicenseSchema.index({ status: 1, createdAt: -1 })
LicenseSchema.index({ expiresAt: 1 })
