import { verifySmtp } from './mail.js'

try {
  await verifySmtp()
  console.log('SMTP connection and authentication verified.')
} catch (error) {
  if (error.code === 'EAUTH') {
    console.error(
      'SMTP authentication failed. Check the sending address and app password.',
    )
  } else if (!error.code) {
    console.error(
      'SMTP configuration is incomplete. Check the SMTP settings in server/.env.',
    )
  } else {
    console.error('SMTP connection failed (' + error.code + ').')
  }
  process.exitCode = 1
}
