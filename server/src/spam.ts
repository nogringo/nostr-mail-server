import { request } from 'node:http'

// Rspamd answers in a few seconds: past that, the message goes through unchecked.
const TIMEOUT_MS = 20_000
const NOT_PRINTABLE = /[^\x21-\x7e]/g

export type SpamVerdict = 'ham' | 'spam' | 'reject' | 'defer'

export interface SpamResult {
  verdict: SpamVerdict
  score: number
}

export interface SpamEnvelope {
  ip: string
  helo: string
  // The client's name found in reverse DNS, or null.
  hostname: string | null
  mailFrom: string
  recipients: string[]
  queueId: string
}

// Returns null for a message it did not check.
export type SpamCheck = (message: Buffer, envelope: SpamEnvelope) => Promise<SpamResult | null>

export const NO_SPAM_CHECK: SpamCheck = async () => null

export interface SpamLogger {
  info(details: object, message: string): void
}

// The actions of https://docs.rspamd.com/developers/protocol. The greylist module answers `soft reject` to a
// first attempt, so a `greylist` action left over lets the message through.
const VERDICTS: Record<string, SpamVerdict> = {
  'no action': 'ham',
  greylist: 'ham',
  'add header': 'spam',
  'rewrite subject': 'spam',
  'soft reject': 'defer',
  reject: 'reject',
}

interface RspamdReply {
  action?: unknown
  score?: unknown
}

// A filter that fails lets the message through unchecked, so that no mail is lost while Rspamd is down.
export function createRspamdCheck(url: string, logger: SpamLogger): SpamCheck {
  const endpoint = new URL('/checkv2', url)
  return async (message, envelope) => {
    try {
      const reply = await post(endpoint, message, headersOf(envelope))
      const verdict = typeof reply.action === 'string' ? VERDICTS[reply.action] : undefined
      if (!verdict) throw new Error(`Unknown action ${String(reply.action)}`)
      return { verdict, score: typeof reply.score === 'number' ? reply.score : 0 }
    } catch (error) {
      logger.info({ reason: (error as Error).message }, 'The spam filter did not check a message')
      return null
    }
  }
}

// Rspamd reads the envelope from these fields. A field value cannot hold every character a client sends.
function headersOf(envelope: SpamEnvelope): Record<string, string | string[]> {
  const printable = (value: string) => value.replace(NOT_PRINTABLE, '')
  const headers: Record<string, string | string[]> = {
    IP: envelope.ip,
    Helo: printable(envelope.helo),
    'Queue-Id': printable(envelope.queueId),
    Rcpt: envelope.recipients.map(printable),
  }
  if (envelope.hostname) headers.Hostname = printable(envelope.hostname)
  if (envelope.mailFrom) headers.From = printable(envelope.mailFrom)
  return headers
}

function post(url: URL, body: Buffer, headers: Record<string, string | string[]>): Promise<RspamdReply> {
  return new Promise((resolve, reject) => {
    const outgoing = request(
      url,
      { method: 'POST', headers: { ...headers, 'Content-Length': body.length }, timeout: TIMEOUT_MS },
      (response) => {
        const chunks: Buffer[] = []
        response.on('data', (chunk: Buffer) => chunks.push(chunk))
        response.on('error', reject)
        response.on('end', () => {
          if (response.statusCode !== 200) return reject(new Error(`HTTP ${response.statusCode}`))
          try {
            resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')))
          } catch {
            reject(new Error('The reply is not JSON'))
          }
        })
      },
    )
    outgoing.on('timeout', () => outgoing.destroy(new Error('Timed out')))
    outgoing.on('error', reject)
    outgoing.end(body)
  })
}
