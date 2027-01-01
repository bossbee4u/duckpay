import { Injectable } from '@nestjs/common'
import { InjectModel } from '@nestjs/mongoose'
import { Model } from 'mongoose'
import { PLAN_CATALOG } from '../billing/plan-catalog'
import {
  StoredAppUpdate,
  StoredCheckoutFooter,
  StoredPaymentMethod,
  StoredPlanConfig,
  SystemSettings,
  SystemSettingsDocument,
} from './schemas/system-settings.schema'

const CACHE_TTL_MS = 30_000

const DEFAULT_PAYMENT_METHODS: StoredPaymentMethod[] = [
  {
    id: 'easypaisa',
    label: 'Easypaisa',
    accountTitle: process.env.CHECKOUT_ACCOUNT_TITLE?.trim() || 'DuckPay',
    number: process.env.CHECKOUT_EASYPAISA_NUMBER?.trim() || '',
    note: '',
    enabled: true,
  },
  {
    id: 'jazzcash',
    label: 'JazzCash',
    accountTitle: process.env.CHECKOUT_ACCOUNT_TITLE?.trim() || 'DuckPay',
    number: process.env.CHECKOUT_JAZZCASH_NUMBER?.trim() || '',
    note: '',
    enabled: true,
  },
  {
    id: 'sadapay',
    label: 'SadaPay',
    accountTitle: process.env.CHECKOUT_ACCOUNT_TITLE?.trim() || 'DuckPay',
    number: process.env.CHECKOUT_SADAPAY_NUMBER?.trim() || '',
    note: '',
    enabled: true,
  },
  {
    id: 'nayapay',
    label: 'NayaPay',
    accountTitle: process.env.CHECKOUT_ACCOUNT_TITLE?.trim() || 'DuckPay',
    number: process.env.CHECKOUT_NAYAPAY_NUMBER?.trim() || '',
    note: '',
    enabled: true,
  },
]

function defaultAppUpdate(): StoredAppUpdate {
  const code = Number.parseInt(process.env.LATEST_APP_VERSION_CODE ?? '1', 10)
  return {
    versionCode: Number.isFinite(code) ? code : 1,
    versionName: process.env.LATEST_APP_VERSION_NAME?.trim() || '1.0.0',
    apkUrl: process.env.LATEST_APP_APK_URL?.trim() || '',
    releaseNotes:
      process.env.LATEST_APP_RELEASE_NOTES?.trim() ||
      'Improved reliability and bug fixes.',
    forceUpdate: false,
  }
}

function defaultCheckoutFooter(): StoredCheckoutFooter {
  return {
    text: 'Powered by DuckPay · © DuckPay',
    url: process.env.FRONTEND_URL?.trim() || 'https://duckpay-ten.vercel.app',
  }
}

@Injectable()
export class SystemSettingsService {
  private cache: {
    plans: StoredPlanConfig[]
    paymentMethods: StoredPaymentMethod[]
    appUpdate: StoredAppUpdate
    checkoutFooter: StoredCheckoutFooter
    expiresAt: number
  } | null = null

  constructor(
    @InjectModel(SystemSettings.name)
    private readonly model: Model<SystemSettingsDocument>,
  ) {}

  async getSettings() {
    if (this.cache && Date.now() < this.cache.expiresAt) {
      return {
        plans: this.cache.plans,
        paymentMethods: this.cache.paymentMethods,
        appUpdate: this.cache.appUpdate,
        checkoutFooter: this.cache.checkoutFooter,
      }
    }

    const doc = await this.model.findOne({ key: 'global' }).lean()
    const plans = doc?.plans?.length ? doc.plans : PLAN_CATALOG
    const paymentMethods = doc?.paymentMethods?.length
      ? doc.paymentMethods
      : DEFAULT_PAYMENT_METHODS
    const appUpdate = doc?.appUpdate?.versionCode
      ? { ...defaultAppUpdate(), ...doc.appUpdate }
      : defaultAppUpdate()
    const checkoutFooter = doc?.checkoutFooter?.text
      ? { ...defaultCheckoutFooter(), ...doc.checkoutFooter }
      : defaultCheckoutFooter()

    this.cache = {
      plans,
      paymentMethods,
      appUpdate,
      checkoutFooter,
      expiresAt: Date.now() + CACHE_TTL_MS,
    }
    return { plans, paymentMethods, appUpdate, checkoutFooter }
  }

  async updatePlans(plans: StoredPlanConfig[]) {
    const cleaned = plans.map((p) => ({
      ...p,
      features: Array.isArray(p.features)
        ? p.features.map((f) => String(f).trim()).filter(Boolean)
        : undefined,
    }))
    const updated = await this.model
      .findOneAndUpdate(
        { key: 'global' },
        { $set: { plans: cleaned } },
        { upsert: true, new: true },
      )
      .lean()
    this.cache = null
    return { plans: updated?.plans ?? cleaned }
  }

  async updatePaymentMethods(paymentMethods: StoredPaymentMethod[]) {
    const cleaned = paymentMethods
      .map((m) => ({
        id: m.id.trim().toLowerCase().replace(/[^a-z0-9_-]/g, ''),
        label: m.label.trim(),
        accountTitle: m.accountTitle.trim(),
        number: m.number.trim(),
        note: (m.note ?? '').trim(),
        enabled: m.enabled !== false,
      }))
      .filter((m) => m.id && m.label)
    const updated = await this.model
      .findOneAndUpdate(
        { key: 'global' },
        { $set: { paymentMethods: cleaned } },
        { upsert: true, new: true },
      )
      .lean()
    this.cache = null
    return { paymentMethods: updated?.paymentMethods ?? cleaned }
  }

  async updateAppUpdate(appUpdate: StoredAppUpdate) {
    const cleaned: StoredAppUpdate = {
      versionCode: Math.max(1, Number(appUpdate.versionCode) || 1),
      versionName: (appUpdate.versionName || '1.0.0').trim(),
      apkUrl: (appUpdate.apkUrl || '').trim(),
      releaseNotes: (appUpdate.releaseNotes || '').trim(),
      forceUpdate: Boolean(appUpdate.forceUpdate),
    }
    const updated = await this.model
      .findOneAndUpdate(
        { key: 'global' },
        { $set: { appUpdate: cleaned } },
        { upsert: true, new: true },
      )
      .lean()
    this.cache = null
    return { appUpdate: updated?.appUpdate ?? cleaned }
  }

  async updateCheckoutFooter(input: Partial<StoredCheckoutFooter>) {
    const defaults = defaultCheckoutFooter()
    const text = (input.text ?? defaults.text).trim().slice(0, 160)
    const rawUrl = (input.url ?? '').trim().slice(0, 300)
    const url =
      rawUrl && /^https?:\/\//i.test(rawUrl) ? rawUrl : ''
    const cleaned: StoredCheckoutFooter = {
      text: text || defaults.text,
      url,
    }
    const updated = await this.model
      .findOneAndUpdate(
        { key: 'global' },
        { $set: { checkoutFooter: cleaned } },
        { upsert: true, new: true },
      )
      .lean()
    this.cache = null
    return { checkoutFooter: updated?.checkoutFooter ?? cleaned }
  }
}
