export function getMailTransportConfig() {
  const host = process.env.MAIL_HOST?.trim() || undefined
  const rawPort = process.env.MAIL_PORT?.trim()
  const parsedPort = rawPort ? Number.parseInt(rawPort, 10) : 465
  const port = Number.isFinite(parsedPort) && parsedPort > 0 ? parsedPort : 465

  const rawSecure = process.env.MAIL_SECURE?.trim().toLowerCase()
  const secure =
    rawSecure === 'true'
      ? true
      : rawSecure === 'false'
        ? false
        : port === 465

  const user = process.env.MAIL_USER?.trim() || undefined
  const pass = process.env.MAIL_PASS?.trim() || undefined

  return {
    host,
    port,
    secure,
    family: 4,
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 15_000,
    ...(user || pass
      ? {
          auth: {
            user,
            pass,
          },
        }
      : {}),
  }
}

export function getMailConfigSummary() {
  const cfg = getMailTransportConfig()
  return {
    host: cfg.host ?? null,
    port: cfg.port,
    secure: cfg.secure,
    hasUser: Boolean(process.env.MAIL_USER?.trim()),
    hasPass: Boolean(process.env.MAIL_PASS?.trim()),
    from:
      process.env.MAIL_FROM_NOTIFICATIONS?.trim() ||
      process.env.MAIL_FROM?.trim() ||
      process.env.MAIL_USER?.trim() ||
      null,
  }
}

export const mailTransportConfig = getMailTransportConfig()
