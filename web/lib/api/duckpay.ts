'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ApiEndpoints } from '@/config/api'
import httpBrowserClient from '@/lib/httpBrowserClient'

export type LicenseTier = 'FREE' | 'STARTER' | 'PRO' | 'ENTERPRISE'
export type LicenseStatus = 'UNCLAIMED' | 'ACTIVE' | 'REVOKED' | 'EXPIRED'
export type PaymentStatus =
  | 'PARSED'
  | 'CLOUD_PARSED'
  | 'NEEDS_CLOUD_PARSE'
  | 'CLAIMED'

export interface EffectivePlan {
  tier: LicenseTier
  limits: {
    tier: LicenseTier
    maxTerminals: number
    monthlyVerifiedPayments: number | null
    hmacWebhooks: boolean
    prioritySupport: boolean
  }
  licenseKey: string | null
  businessName: string | null
  expiresAt: string | null
  isPaid: boolean
}

export interface MerchantApiKeySummary {
  keyPrefix: string
  label: string
  createdAt: string | null
  lastUsedAt: string | null
}

export interface LicensingMeResponse {
  plan: EffectivePlan
  apiKey: MerchantApiKeySummary | null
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
  claimedAt: string | null
  claimedByOrderId: string | null
  webhookDispatchedAt: string | null
  createdAt: string
}

export interface PaginatedResponse<T> {
  items: T[]
  total: number
  page: number
  limit: number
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
  amountPatterns: string[]
  txIdPatterns: string[]
  senderPatterns: string[]
  enabled: boolean
  priority: number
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
}

// --- Licensing Hooks ---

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
    },
  })
}

export function useRotateMerchantApiKey() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (payload: { label?: string } = {}) => {
      const { data } = await httpBrowserClient.post<{
        apiKey: string
        keyPrefix: string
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
