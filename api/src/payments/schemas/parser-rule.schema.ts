import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose'
import { Document, SchemaTypes, Types } from 'mongoose'
import { User } from '../../users/schemas/user.schema'

export type ParserRuleDocument = ParserRule & Document

@Schema({ timestamps: true, collection: 'parser_rules' })
export class ParserRule {
  _id?: Types.ObjectId

  @Prop({ type: String, required: true, unique: true, lowercase: true, trim: true })
  provider: string

  @Prop({ type: String, required: true, trim: true, maxlength: 80 })
  displayName: string

  @Prop({ type: String, required: true, lowercase: true, trim: true })
  packageName: string

  /** Additional Android package IDs for the same wallet (e.g. consumer + business apps) */
  @Prop({ type: [String], default: [] })
  packageNames: string[]

  /** 'PK' for Pakistani wallets/banks, 'INTL' for international wallets */
  @Prop({ type: String, default: 'PK', uppercase: true, trim: true, maxlength: 16 })
  region: string

  /** Fallback ISO currency code when the notification omits a currency symbol */
  @Prop({ type: String, default: 'PKR', uppercase: true, trim: true, maxlength: 10 })
  defaultCurrency: string

  @Prop({ type: [String], default: [] })
  amountPatterns: string[]

  @Prop({ type: [String], default: [] })
  currencyPatterns: string[]

  @Prop({ type: [String], default: [] })
  txIdPatterns: string[]

  @Prop({ type: [String], default: [] })
  senderPatterns: string[]

  /** Optional per-wallet patterns that explicitly confirm an incoming payment */
  @Prop({ type: [String], default: [] })
  incomingPatterns: string[]

  /** Optional per-wallet patterns to ignore (promos, outgoing debits, OTPs) */
  @Prop({ type: [String], default: [] })
  ignorePatterns: string[]

  @Prop({ type: Boolean, default: true })
  enabled: boolean

  @Prop({ type: Number, default: 50 })
  priority: number

  @Prop({ type: SchemaTypes.ObjectId, ref: User.name, default: null })
  updatedBy?: Types.ObjectId | null

  createdAt?: Date
  updatedAt?: Date
}

export const ParserRuleSchema = SchemaFactory.createForClass(ParserRule)

ParserRuleSchema.index({ enabled: 1, priority: -1 })
ParserRuleSchema.index({ packageName: 1 })
ParserRuleSchema.index({ packageNames: 1 })
