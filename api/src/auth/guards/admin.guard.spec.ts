import { ForbiddenException, UnauthorizedException } from '@nestjs/common'
import { UserRole } from '../../users/user-roles.enum'
import { AdminGuard, isAdminUser } from './admin.guard'

const makeCtx = (user?: any) =>
  ({
    switchToHttp: () => ({ getRequest: () => ({ user }) }),
  }) as any

describe('AdminGuard', () => {
  const prevEnv = process.env.BOOTSTRAP_ADMIN_EMAILS

  beforeEach(() => {
    process.env.BOOTSTRAP_ADMIN_EMAILS = 'founder@duckpay.com'
  })

  afterAll(() => {
    process.env.BOOTSTRAP_ADMIN_EMAILS = prevEnv
  })

  it('allows users with ADMIN role', () => {
    expect(isAdminUser({ role: UserRole.ADMIN, email: 'a@b.com' })).toBe(true)
    expect(
      new AdminGuard().canActivate(makeCtx({ role: UserRole.ADMIN })),
    ).toBe(true)
  })

  it('allows verified bootstrap admin emails', () => {
    expect(
      isAdminUser({
        role: UserRole.REGULAR,
        email: 'FOUNDER@duckpay.com',
        emailVerifiedAt: new Date(),
      }),
    ).toBe(true)
  })

  it('rejects unverified bootstrap admin emails', () => {
    expect(
      isAdminUser({
        role: UserRole.REGULAR,
        email: 'founder@duckpay.com',
        emailVerifiedAt: null,
      }),
    ).toBe(false)
    expect(() =>
      new AdminGuard().canActivate(
        makeCtx({
          role: UserRole.REGULAR,
          email: 'founder@duckpay.com',
          emailVerifiedAt: null,
        }),
      ),
    ).toThrow(ForbiddenException)
  })

  it('rejects missing user with UnauthorizedException', () => {
    expect(() => new AdminGuard().canActivate(makeCtx(undefined))).toThrow(
      UnauthorizedException,
    )
  })
})
