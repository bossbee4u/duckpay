import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose'
import { Document, SchemaTypes, Types } from 'mongoose'
import { User } from '../../users/schemas/user.schema'

export type MerchantApiKeyDocument = MerchantApiKey & Document

/**
 * Stores only SHA-256 hashes of merchant API keys (dp_live_sec_*).
 * Raw secrets are returned once upon rotation and never persisted.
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

  @Prop({ type: String, trim: true, maxlength: 80, default: 'Primary Key' })
  label: string

  @Prop({ type: Date, default: null })
  revokedAt?: Date | null

  @Prop({ type: Date, default: null })
  lastUsedAt?: Date | null

  createdAt?: Date
  updatedAt?: Date
}

export const MerchantApiKeySchema = SchemaFactory.createForClass(MerchantApiKey)

MerchantApiKeySchema.index({ user: 1, revokedAt: 1 })
