import { BadRequestException } from '@nestjs/common'

export interface PresetWallet {
  provider: string
  displayName: string
  monogram: string
  packageName: string
}

export const PRESET_PAKISTANI_WALLETS: ReadonlyArray<PresetWallet> = [
  {
    provider: 'easypaisa',
    displayName: 'Easypaisa',
    monogram: 'EP',
    packageName: 'pk.com.telenor.phoenix',
  },
  {
    provider: 'jazzcash',
    displayName: 'JazzCash',
    monogram: 'JC',
    packageName: 'com.techlogix.mobilinkcustomer',
  },
  {
    provider: 'sadapay',
    displayName: 'SadaPay',
    monogram: 'SP',
    packageName: 'com.sadapay.app',
  },
  {
    provider: 'nayapay',
    displayName: 'NayaPay',
    monogram: 'NP',
    packageName: 'com.nayapay.app',
  },
]

// 17 hardcoded anti-hijacking blocked packages (messaging, SMS, authenticators)
export const BLOCKED_PACKAGES: ReadonlySet<string> = new Set([
  'com.whatsapp',
  'com.whatsapp.w4b',
  'org.telegram.messenger',
  'org.telegram.messenger.web',
  'org.thoughtcrime.securesms',
  'com.facebook.orca',
  'com.facebook.mlite',
  'com.google.android.apps.messaging',
  'com.samsung.android.messaging',
  'com.android.mms',
  'com.google.android.apps.authenticator2',
  'com.azure.authenticator',
  'com.duosecurity.duomobile',
  'com.authy.authy',
  'com.viber.voip',
  'com.discord',
  'com.skype.raider',
])

// 6 anti-hijacking substring guards
export const BLOCKED_PACKAGE_SUBSTRINGS: ReadonlyArray<string> = [
  'whatsapp',
  'telegram',
  'authenticator',
  'securesms',
  'mms',
  '.messaging',
]

export function isPackageBlocked(packageName: string | null | undefined): boolean {
  if (!packageName || !packageName.trim()) return true
  const normalized = packageName.trim().toLowerCase()
  if (BLOCKED_PACKAGES.has(normalized)) return true
  return BLOCKED_PACKAGE_SUBSTRINGS.some((sub) => normalized.includes(sub))
}

export function assertPackageAllowed(packageName: string): void {
  if (isPackageBlocked(packageName)) {
    throw new BadRequestException({
      error: `Package "${packageName}" is blocked by the anti-hijacking guard`,
      code: 'PACKAGE_BLOCKED',
    })
  }
}
