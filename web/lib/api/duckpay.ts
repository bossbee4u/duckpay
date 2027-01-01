'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ApiEndpoints } from '@/config/api'
import httpBrowserClient from '@/lib/httpBrowserClient'

export type LicenseTier = 'FREE' | 'STARTER' | 'PRO' | 'ENTERPRISE'
export type LicenseStatus = 'UNCLAIMED' | 'ACTIVE' | 'REVOKED' | 'EXPIRED'
export type MerchantKeyScope = 'STORE_READ' | 'DEVICE_INGEST'
export type PaymentStatus =
  | 'PARSED'
  | 'CLOUD_PARSED'
  | 'NEEDS_CLOUD_PARSE'
  | 'QUOTA_LOCKED'
  | 'CLAIMED'

export interface EffectivePlan {
  tier: LicenseTier
  limits: {
    tier: LicenseTier
    maxTerminals: number
    monthlyCapturedPayments: number | null
    readApiRequestsPerMinute: number
    hmacWebhooks: boolean
    prioritySupport: boolean
  }
  licenseKey: string | null
  businessName: string | null
  expiresAt: string | null
  isPaid: boolean
}

export interface ScopedKeyItem {
  id: string
  keyPrefix: string
  scope: MerchantKeyScope
  label: string
  deviceId?: string | null
  createdAt: string | null
  lastUsedAt: string | null
}

export interface LicensingMeResponse {
  plan: EffectivePlan
  apiKey: ScopedKeyItem | null
  keys: ScopedKeyItem[]
}

export interface PaymentTransaction {
  _id: string
  deviceId: string
  txDocId: string
  provider: string
  packageName: string
  amount: number | null
  currency: string
  transactionId: string
  senderName: string | null
  rawTitle: string
  rawText: string
  status: PaymentStatus
  postedAt: string
  webhookDispatchedAt: string | null
  createdAt: string
}

export interface PaginatedResponse<T> {
  items: T[]
  total: number
  page: number
  limit: number
  quotaLockedCount?: number
  monthlyCapturedCount?: number
}

export interface AdminLicenseItem {
  _id: string
  licenseKey: string
  tier: LicenseTier
  status: LicenseStatus
  validityDays: number
  maxTerminals: number
  note?: string
  businessName?: string
  claimedBy?: { _id: string; name?: string; email?: string } | null
  claimedAt?: string | null
  expiresAt?: string | null
  boundDeviceIds: string[]
  revokedAt?: string | null
  revokedReason?: string
  createdAt: string
}

export interface AdminTelemetry {
  users: { total: number; admins: number }
  licenses: {
    active: number
    unclaimed: number
    revoked: number
    expired: number
  }
  payments: {
    totalCaptured: number
    totalClaimed: number
    quotaLocked?: number
    needsCloudParse: number
    parserRules: number
  }
}

export interface AdminUserItem {
  _id: string
  name?: string
  email: string
  role: string
  emailVerifiedAt?: string | null
  createdAt?: string
}

export interface ParserRuleItem {
  _id?: string
  provider: string
  displayName: string
  packageName: string
  packageNames?: string[]
  region?: string
  defaultCurrency?: string
  amountPatterns: string[]
  currencyPatterns?: string[]
  txIdPatterns: string[]
  senderPatterns: string[]
  incomingPatterns?: string[]
  ignorePatterns?: string[]
  enabled: boolean
  priority: number
}

export interface UnparsedTransactionSample {
  _id: string
  provider: string
  packageName: string
  rawTitle: string
  rawText: string
  amount: number | null
  currency: string
  transactionId: string
  senderName: string | null
  postedAt: string
  createdAt: string
}

export interface AdminUnparsedResponse {
  items: UnparsedTransactionSample[]
  total: number
  byPackage: Array<{
    packageName: string
    provider: string
    count: number
    latestAt: string
  }>
  aiParserEnabled: boolean
}

export const duckpayKeys = {
  licensingMe: ['duckpay', 'licensing', 'me'] as const,
  transactions: (filters: Record<string, unknown>) =>
    ['duckpay', 'payments', 'transactions', filters] as const,
  adminTelemetry: ['duckpay', 'admin', 'telemetry'] as const,
  adminLicenses: (filters: Record<string, unknown>) =>
    ['duckpay', 'admin', 'licenses', filters] as const,
  adminAdmins: ['duckpay', 'admin', 'admins'] as const,
  adminParserRules: ['duckpay', 'admin', 'parser-rules'] as const,
  adminUnparsed: (packageName?: string) =>
    ['duckpay', 'admin', 'parser-rules', 'unparsed', packageName ?? ''] as const,
  checkoutConfig: ['duckpay', 'checkout', 'config'] as const,
  checkoutSessions: ['duckpay', 'checkout', 'sessions'] as const,
}

// --- Licensing & Scoped Keys Hooks ---

export function useLicensingMe() {
  return useQuery<LicensingMeResponse>({
    queryKey: duckpayKeys.licensingMe,
    queryFn: async () => {
      const { data } = await httpBrowserClient.get(ApiEndpoints.licensing.me())
      return data
    },
  })
}

export function useActivateLicense() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (payload: {
      licenseKey: string
      businessName?: string
    }) => {
      const { data } = await httpBrowserClient.post(
        ApiEndpoints.licensing.activate(),
        payload
      )
      return data
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: duckpayKeys.licensingMe })
      qc.invalidateQueries({ queryKey: ['duckpay', 'payments'] })
    },
  })
}

export function useRotateMerchantApiKey() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (payload: { label?: string } = {}) => {
      const { data } = await httpBrowserClient.post<{
        id: string
        apiKey: string
        keyPrefix: string
        scope: MerchantKeyScope
        label: string
        createdAt: string
      }>(ApiEndpoints.licensing.rotateApiKey(), payload)
      return data
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: duckpayKeys.licensingMe })
    },
  })
}

export function useCreateDeviceKey() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (payload: { label?: string; deviceId?: string } = {}) => {
      const { data } = await httpBrowserClient.post<{
        id: string
        deviceKey: string
        keyPrefix: string
        scope: MerchantKeyScope
        label: string
        deviceId: string | null
        createdAt: string
      }>(ApiEndpoints.licensing.createDeviceKey(), payload)
      return data
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: duckpayKeys.licensingMe })
    },
  })
}

export function useRevokeScopedKey() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      const { data } = await httpBrowserClient.delete(
        ApiEndpoints.licensing.revokeKey(id)
      )
      return data
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: duckpayKeys.licensingMe })
    },
  })
}

// --- Payment Hooks ---

export function usePaymentTransactions(filters: {
  search?: string
  status?: PaymentStatus | ''
  provider?: string
  page?: number
  limit?: number
}) {
  return useQuery<PaginatedResponse<PaymentTransaction>>({
    queryKey: duckpayKeys.transactions(filters),
    queryFn: async () => {
      const params: Record<string, string | number> = {
        page: filters.page ?? 1,
        limit: filters.limit ?? 20,
      }
      if (filters.search?.trim()) params.search = filters.search.trim()
      if (filters.status) params.status = filters.status
      if (filters.provider?.trim()) params.provider = filters.provider.trim()
      const { data } = await httpBrowserClient.get(
        ApiEndpoints.payments.transactions(),
        { params }
      )
      return data
    },
  })
}

export function useSendTestPaymentWebhook() {
  return useMutation({
    mutationFn: async () => {
      const { data } = await httpBrowserClient.post<{ enqueued: number }>(
        ApiEndpoints.payments.testWebhook()
      )
      return data
    },
  })
}

// --- Admin Hooks ---

export function useAdminTelemetry(enabled = true) {
  return useQuery<AdminTelemetry>({
    queryKey: duckpayKeys.adminTelemetry,
    queryFn: async () => {
      const { data } = await httpBrowserClient.get(
        ApiEndpoints.admin.telemetry()
      )
      return data
    },
    enabled,
  })
}

export function useAdminLicenses(
  filters: {
    search?: string
    status?: LicenseStatus | ''
    page?: number
    limit?: number
  },
  enabled = true
) {
  return useQuery<PaginatedResponse<AdminLicenseItem>>({
    queryKey: duckpayKeys.adminLicenses(filters),
    queryFn: async () => {
      const params: Record<string, string | number> = {
        page: filters.page ?? 1,
        limit: filters.limit ?? 20,
      }
      if (filters.search?.trim()) params.search = filters.search.trim()
      if (filters.status) params.status = filters.status
      const { data } = await httpBrowserClient.get(
        ApiEndpoints.admin.licenses(),
        { params }
      )
      return data
    },
    enabled,
  })
}

export function useMintLicense() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (payload: {
      tier: LicenseTier
      validityDays: number
      maxTerminals?: number
      note?: string
    }) => {
      const { data } = await httpBrowserClient.post<AdminLicenseItem>(
        ApiEndpoints.admin.mintLicense(),
        payload
      )
      return data
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['duckpay', 'admin'] })
    },
  })
}

export function useLicenseAction() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (
      action:
        | { type: 'extend'; licenseKey: string; days: number }
        | { type: 'unbind'; licenseKey: string; deviceId?: string }
        | { type: 'revoke'; licenseKey: string; reason?: string }
    ) => {
      if (action.type === 'extend') {
        const { data } = await httpBrowserClient.post(
          ApiEndpoints.admin.extendLicense(action.licenseKey),
          { days: action.days }
        )
        return data
      }
      if (action.type === 'unbind') {
        const { data } = await httpBrowserClient.post(
          ApiEndpoints.admin.unbindDevice(action.licenseKey),
          { deviceId: action.deviceId }
        )
        return data
      }
      const { data } = await httpBrowserClient.post(
        ApiEndpoints.admin.revokeLicense(action.licenseKey),
        { reason: action.reason }
      )
      return data
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['duckpay', 'admin'] })
    },
  })
}

export function useAdminList(enabled = true) {
  return useQuery<{ admins: AdminUserItem[]; bootstrapEmails: string[] }>({
    queryKey: duckpayKeys.adminAdmins,
    queryFn: async () => {
      const { data } = await httpBrowserClient.get(ApiEndpoints.admin.admins())
      return data
    },
    enabled,
  })
}

export function useGrantAdmin() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (email: string) => {
      const { data } = await httpBrowserClient.post(
        ApiEndpoints.admin.grantAdmin(),
        { email }
      )
      return data
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: duckpayKeys.adminAdmins })
      qc.invalidateQueries({ queryKey: duckpayKeys.adminTelemetry })
    },
  })
}

export function useRevokeAdmin() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (email: string) => {
      const { data } = await httpBrowserClient.post(
        ApiEndpoints.admin.revokeAdmin(),
        { email }
      )
      return data
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: duckpayKeys.adminAdmins })
      qc.invalidateQueries({ queryKey: duckpayKeys.adminTelemetry })
    },
  })
}

export function useAdminParserRules(enabled = true) {
  return useQuery<ParserRuleItem[]>({
    queryKey: duckpayKeys.adminParserRules,
    queryFn: async () => {
      const { data } = await httpBrowserClient.get(
        ApiEndpoints.admin.parserRules()
      )
      return data
    },
    enabled,
  })
}

export function useSyncDefaultParserRules() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async () => {
      const { data } = await httpBrowserClient.post<{
        seeded: number
        total: number
      }>(ApiEndpoints.admin.syncDefaultRules())
      return data
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: duckpayKeys.adminParserRules })
      qc.invalidateQueries({ queryKey: duckpayKeys.adminTelemetry })
    },
  })
}

export function useUpsertParserRule() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (rule: ParserRuleItem) => {
      const { provider, _id: _ignored, ...body } = rule
      const { data } = await httpBrowserClient.put(
        ApiEndpoints.admin.upsertParserRule(provider),
        body
      )
      return data
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: duckpayKeys.adminParserRules })
      qc.invalidateQueries({ queryKey: duckpayKeys.adminTelemetry })
    },
  })
}

export function useDeleteParserRule() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (provider: string) => {
      const { data } = await httpBrowserClient.delete(
        ApiEndpoints.admin.deleteParserRule(provider)
      )
      return data
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: duckpayKeys.adminParserRules })
      qc.invalidateQueries({ queryKey: duckpayKeys.adminTelemetry })
    },
  })
}

export function useAdminUnparsedTransactions(
  enabled = true,
  packageName?: string
) {
  return useQuery<AdminUnparsedResponse>({
    queryKey: duckpayKeys.adminUnparsed(packageName),
    queryFn: async () => {
      const { data } = await httpBrowserClient.get(
        ApiEndpoints.admin.unparsedTransactions(packageName)
      )
      return data
    },
    enabled,
  })
}

export function useTestParserRule() {
  return useMutation({
    mutationFn: async (payload: {
      packageName: string
      title?: string
      text: string
      provider?: string
      draftRule?: ParserRuleItem
    }) => {
      const { data } = await httpBrowserClient.post<{
        isIncoming: boolean
        aiParserEnabled: boolean
        parsed: {
          provider: string
          amount: number | null
          currency: string
          transactionId: string
          senderName: string | null
          status: PaymentStatus
          txDocId: string
          matchedByRule: boolean
          isIncoming: boolean
        }
      }>(ApiEndpoints.admin.testParserRule(), payload)
      return data
    },
  })
}

export function useReparseTransactions() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (payload: {
      packageName?: string
      provider?: string
      limit?: number
    }) => {
      const { data } = await httpBrowserClient.post<{
        scanned: number
        reparsed: number
        stillUnparsed: number
        skippedConflicts: number
      }>(ApiEndpoints.admin.reparseTransactions(), payload)
      return data
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['duckpay', 'admin', 'parser-rules'] })
      qc.invalidateQueries({ queryKey: duckpayKeys.adminTelemetry })
    },
  })
}

// --- Store Checkout Config Hooks ---

export interface WalletMerchantFieldSpec {
  key: 'accountTitle' | 'accountNumber' | 'iban'
  label: string
  placeholder: string
  required: boolean
}

export interface WalletBuyerInputSpec {
  key: 'transactionId' | 'senderName'
  label: string
  placeholder: string
  helperText: string
  required: boolean
}

export interface WalletTemplateItem {
  provider: string
  displayName: string
  region: 'PK' | 'INTL'
  category: 'MOBILE_WALLET' | 'BANK' | 'INTERNATIONAL'
  defaultCurrency: string
  merchantFields: WalletMerchantFieldSpec[]
  buyerInputs: {
    primary: WalletBuyerInputSpec
    fallback: WalletBuyerInputSpec
  }
}

export interface StoreCheckoutBranding {
  storeName: string
  logoUrl: string
  email: string
  whatsapp: string
  phone: string
}

export interface StoreCheckoutConfirmation {
  mode: 'DUCKPAY' | 'REDIRECT'
  customUrl: string
}

export interface StoredMerchantWalletItem {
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

export interface StoreCheckoutConfigData {
  branding: StoreCheckoutBranding
  confirmation: StoreCheckoutConfirmation
  wallets: StoredMerchantWalletItem[]
}

export interface StoreCheckoutConfigResponse {
  config: StoreCheckoutConfigData
  walletTemplates: WalletTemplateItem[]
  plan: {
    tier: LicenseTier
    isPaid: boolean
  }
  footer: {
    show: boolean
    text: string
    url: string
  }
}

export function useCheckoutConfig() {
  return useQuery<StoreCheckoutConfigResponse>({
    queryKey: duckpayKeys.checkoutConfig,
    queryFn: async () => {
      const { data } = await httpBrowserClient.get(
        ApiEndpoints.checkout.getConfig(),
      )
      return data
    },
  })
}

export function useUpdateCheckoutConfig() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (payload: Partial<StoreCheckoutConfigData>) => {
      const { data } = await httpBrowserClient.put<StoreCheckoutConfigResponse>(
        ApiEndpoints.checkout.updateConfig(),
        payload,
      )
      return data
    },
    onSuccess: (data) => {
      qc.setQueryData(duckpayKeys.checkoutConfig, data)
    },
  })
}

export function useUpdateCheckoutFooter() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (payload: { text: string; url: string }) => {
      const { data } = await httpBrowserClient.post(
        ApiEndpoints.admin.updateCheckoutFooter(),
        payload,
      )
      return data
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin-system-settings'] })
      qc.invalidateQueries({ queryKey: duckpayKeys.checkoutConfig })
    },
  })
}

export interface CheckoutSessionItem {
  sessionId: string
  checkoutUrl: string
  source: 'API' | 'PAYMENT_LINK'
  status: 'PENDING' | 'PAID' | 'EXPIRED' | 'CANCELLED'
  amount: number
  currency: string
  orderId: string | null
  description: string | null
  customerName: string | null
  confirmationMode: 'DUCKPAY' | 'REDIRECT'
  expiresAt: string
  paidAt: string | null
  matchedProvider: string | null
  matchedTransactionId: string | null
  matchedSenderName: string | null
  createdAt: string | null
}

export function useCheckoutSessions(limit = 30) {
  return useQuery<{ items: CheckoutSessionItem[] }>({
    queryKey: duckpayKeys.checkoutSessions,
    queryFn: async () => {
      const { data } = await httpBrowserClient.get(
        ApiEndpoints.checkout.listSessions(limit),
      )
      return data
    },
  })
}

export function useCreateCheckoutSession() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (payload: {
      amount: number
      currency?: string
      orderId?: string
      description?: string
      allowedWalletProviders?: string[]
      expiresInMinutes?: number
    }) => {
      const { data } = await httpBrowserClient.post<CheckoutSessionItem>(
        ApiEndpoints.checkout.createSession(),
        payload,
      )
      return data
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: duckpayKeys.checkoutSessions })
    },
  })
}

export interface AppVersionInfo {
  versionCode: number
  versionName: string
  apkUrl: string
  releaseNotes?: string
  forceUpdate?: boolean
}

export function useAppVersion() {
  return useQuery<AppVersionInfo>({
    queryKey: ['duckpay', 'app-version'] as const,
    queryFn: async () => {
      const { data } = await httpBrowserClient.get<AppVersionInfo>(
        '/payments/app-version',
      )
      return data
    },
    staleTime: 5 * 60_000,
  })
}
