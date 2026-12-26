import { BadRequestException } from '@nestjs/common'
import {
  BLOCKED_PACKAGES,
  BLOCKED_PACKAGE_SUBSTRINGS,
  PRESET_PAKISTANI_WALLETS,
  assertPackageAllowed,
  isPackageBlocked,
} from './security-guards'

describe('SecurityGuards (Anti-Hijacking)', () => {
  it('contains all 17 blocked packages and 6 blocked substrings', () => {
    expect(BLOCKED_PACKAGES.size).toBe(17)
    expect(BLOCKED_PACKAGE_SUBSTRINGS).toHaveLength(6)
  })

  it('allows all 4 preset Pakistani wallets', () => {
    expect(PRESET_PAKISTANI_WALLETS).toHaveLength(4)
    for (const wallet of PRESET_PAKISTANI_WALLETS) {
      expect(isPackageBlocked(wallet.packageName)).toBe(false)
      expect(() => assertPackageAllowed(wallet.packageName)).not.toThrow()
    }
  })

  it('blocks messaging and authenticator apps (exact and substring)', () => {
    for (const pkg of [
      'com.whatsapp',
      'com.whatsapp.w4b',
      'org.telegram.messenger',
      'com.google.android.apps.messaging',
      'com.google.android.apps.authenticator2',
      'com.example.mywhatsappclone',
      'com.vendor.secure.messaging',
      '',
    ]) {
      expect(isPackageBlocked(pkg)).toBe(true)
      expect(() => assertPackageAllowed(pkg)).toThrow(BadRequestException)
    }
  })

  it('allows legitimate custom Pakistani bank apps', () => {
    expect(isPackageBlocked('com.hbl.mobilebanking')).toBe(false)
    expect(isPackageBlocked('com.bankalfalah.alfa')).toBe(false)
  })
})
