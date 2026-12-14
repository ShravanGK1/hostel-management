import nodemailer from 'nodemailer'
import { brand, env, logger } from './config.js'

const host = env.SMTP_HOST?.trim()
const port = Number(env.SMTP_PORT || 587)
const user = env.SMTP_USER?.trim()
const google = host?.toLowerCase() === 'smtp.gmail.com'
const pass = google ? env.SMTP_PASS?.replace(/\s/g, '') : env.SMTP_PASS
const from = env.SMTP_FROM?.trim() || user
export const mailEnabled = Boolean(
  host &&
  from &&
  Number.isInteger(port) &&
  port >= 1 &&
  port <= 65535 &&
  (google || user || pass ? user && pass : true),
)
const transport =
  mailEnabled &&
  nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    requireTLS: Boolean(user) && port !== 465,
    connectionTimeout: 15000,
    greetingTimeout: 15000,
    socketTimeout: 30000,
    ...(user ? { auth: { user, pass } } : {}),
  })

export function verifySmtp() {
  if (!transport) throw Error('SMTP configuration is incomplete.')
  return transport.verify()
}

export async function notify(to, subject, text, attachments) {
  if (!mailEnabled) return false
  try {
    const result = await transport.sendMail({
      from,
      to,
      subject: brand + ' · ' + subject,
      text,
      attachments,
    })
    return result.accepted.length > 0
  } catch (error) {
    logger.warn({ code: error.code }, 'Email delivery failed')
    return false
  }
}
