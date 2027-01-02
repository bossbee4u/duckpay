export function getMailTransportConfig() {
  const port = process.env.MAIL_PORT ? parseInt(process.env.MAIL_PORT, 10) : 465
  const secure =
    process.env.MAIL_SECURE !== undefined
      ? process.env.MAIL_SECURE === 'true'
      : port === 465

  return {
    host: process.env.MAIL_HOST,
    port,
    secure,
    auth: {
      user: process.env.MAIL_USER,
      pass: process.env.MAIL_PASS,
    },
  }
}

export const mailTransportConfig = getMailTransportConfig()
