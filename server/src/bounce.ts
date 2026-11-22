import { randomBytes } from 'node:crypto'
import { fieldValues, splitHeader } from './mime.js'

const MAX_RESPONSE_CHARS = 200
const ENHANCED_STATUS = /\b[245]\.\d{1,3}\.\d{1,3}\b/
const SMTP_REPLY = /^[245]\d\d[ -]/

export interface FailedRecipient {
  address: string
  response: string
}

export interface Bounce {
  domain: string
  // The name the server greets the recipients' servers with.
  reportingMta: string
  mailFrom: string
  arrivalDate: Date
  failed: FailedRecipient[]
  // The email that failed, once it was read.
  original?: Buffer
  // The report stays under this size, to go inline in the rumor.
  maxBytes: number
}

// RFC 3464 and RFC 6522: tells the sender which recipients the email did not reach. The headers of the email
// go along when they fit, and the recipients past the size are only counted.
export function deliveryReport(bounce: Bounce): Buffer {
  const parts = {
    boundary: randomBytes(12).toString('hex'),
    messageId: `<${randomBytes(16).toString('hex')}@${bounce.domain}>`,
    date: rfc5322Date(new Date()),
  }
  const headers = bounce.original ? originalHeaders(bounce.original) : ''
  for (let shown = bounce.failed.length; shown >= 1; shown--) {
    for (const attached of headers ? [headers, ''] : ['']) {
      const report = Buffer.from(compose(bounce, parts, shown, attached))
      if (report.length < bounce.maxBytes) return report
    }
  }
  return Buffer.from(compose(bounce, parts, 1, ''))
}

function compose(
  bounce: Bounce,
  { boundary, messageId, date }: { boundary: string; messageId: string; date: string },
  shown: number,
  headers: string,
): string {
  const failed = bounce.failed.slice(0, shown).map(({ address, response }) => ({ address, response: clean(response) }))
  const hidden = bounce.failed.length - shown
  const [originalId] = bounce.original ? fieldValues(bounce.original, 'message-id') : []

  const lines = [
    `From: Mail Delivery System <MAILER-DAEMON@${bounce.domain}>`,
    `To: <${bounce.mailFrom}>`,
    'Subject: Undelivered Mail Returned to Sender',
    `Date: ${date}`,
    `Message-ID: ${messageId}`,
    ...(originalId ? [`In-Reply-To: ${originalId}`, `References: ${originalId}`] : []),
    'Auto-Submitted: auto-replied',
    'MIME-Version: 1.0',
    `Content-Type: multipart/report; report-type=delivery-status; boundary="${boundary}"`,
    '',
    `--${boundary}`,
    'Content-Type: text/plain; charset=us-ascii',
    '',
    `This is the mail system of ${bounce.domain}.`,
    '',
    'Your email could not be delivered to these recipients:',
    '',
    ...failed.map(({ address, response }) => `<${address}>: ${response}`),
    ...(hidden ? ['', `${hidden} other recipients did not get it either.`] : []),
    '',
    `--${boundary}`,
    'Content-Type: message/delivery-status',
    '',
    `Reporting-MTA: dns; ${bounce.reportingMta}`,
    `Arrival-Date: ${rfc5322Date(bounce.arrivalDate)}`,
    ...failed.flatMap(({ address, response }) => [
      '',
      `Final-Recipient: rfc822; ${address}`,
      'Action: failed',
      `Status: ${ENHANCED_STATUS.exec(response)?.[0] ?? '5.0.0'}`,
      ...(SMTP_REPLY.test(response) ? [`Diagnostic-Code: smtp; ${response}`] : []),
    ]),
    '',
    ...(headers
      ? [`--${boundary}`, 'Content-Type: text/rfc822-headers', 'Content-Transfer-Encoding: 8bit', '', headers]
      : []),
    `--${boundary}--`,
    '',
  ]
  return lines.join('\r\n')
}

// Raw UTF-8 (RFC 6532) stays as it is.
function originalHeaders(original: Buffer): string {
  const fields = splitHeader(original).fields.join('')
  return Buffer.from(fields, 'latin1')
    .toString('utf8')
    .replace(/\r?\n$/, '')
}

// A reply from another server goes on one line of printable ASCII.
function clean(response: string): string {
  return response
    .replace(/\s+/g, ' ')
    .replace(/[^\x20-\x7e]/g, '?')
    .trim()
    .slice(0, MAX_RESPONSE_CHARS)
}

function rfc5322Date(date: Date): string {
  return date.toUTCString().replace('GMT', '+0000')
}
