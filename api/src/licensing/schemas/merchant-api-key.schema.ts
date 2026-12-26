import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose'
import { Document, SchemaTypes, Types } from 'mongoose'
import { User } from '../../users/schemas/user.schema'
import { MerchantKeyScope } from '../licensing.constants'

export type MerchantApiKeyDocument = MerchantApiKey & Document

/**
 * Stores only SHA-256 hashes of scoped DuckPay keys:
 * - STORE_READ (dp_live_sec_*): read-only transaction verification
 * - DEVICE_INGEST (dp_dev_*): Android notification ingest & heartbeat
 * Raw secrets are returned once on creation/rotation and never persisted.
 */
@Schema({ timestamps: true, collection: 'api_keys_index' })
export class MerchantApiKey {
  _id?: Types.ObjectId

  @Prop({ type: SchemaTypes.ObjectId, ref: User.name, required: true })
  user: Types.ObjectId

  @Prop({ type: String, required: true, unique: true })
  keyHash: string

  @Prop({ type: String, required: true })
  keyPrefix: string

  @Prop({
    type: String,
    enum: Object.values(MerchantKeyScope),
    default: MerchantKeyScope.STORE_READ,
    required: true,
  })
  scope: MerchantKeyScope

  @Prop({ type: String, trim: true, maxlength: 80, default: 'Primary Key' })
  label: string

  @Prop({ type: String, trim: true, maxlength: 120, default: null })
  deviceId?: string | null

  @Prop({ type: Date, default: null })
  revokedAt?: Date | null

  @Prop({ type: Date, default: null })
  lastUsedAt?: Date | null

  createdAt?: Date
  updatedAt?: Date
}

export const MerchantApiKeySchema = SchemaFactory.createForClass(MerchantApiKey)

MerchantApiKeySchema.index({ user: 1, scope: 1, revokedAt: 1 })
