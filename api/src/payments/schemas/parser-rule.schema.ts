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

  @Prop({ type: [String], default: [] })
  amountPatterns: string[]

  @Prop({ type: [String], default: [] })
  txIdPatterns: string[]

  @Prop({ type: [String], default: [] })
  senderPatterns: string[]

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
