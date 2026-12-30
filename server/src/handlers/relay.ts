import websocket from '@fastify/websocket'
import type { FastifyBaseLogger, FastifyInstance } from 'fastify'
import { verifyEvent } from 'nostr-tools/pure'
import { asNostrEvent, findTagValue } from '../nostr.js'
import { checkWrapDate, GIFT_WRAP_KIND, type Outbox } from '../outbox.js'
import type { DomainRepository } from '../types.js'

// Apart from the call, as @types/ws does not know closeTimeout.
const SOCKET_OPTIONS = {
  // Clients move mail over 32 KB to Blossom, so a wrap stays well under this.
  maxPayload: 256 * 1024,
  // A client that went away never answers the close, and the server waits for it to stop.
  closeTimeout: 1000,
}

// Replies wait in memory for a client that does not read them.
const MAX_UNREAD_BYTES = 1024 * 1024

type Reply = ['OK', string, boolean, string] | ['CLOSED', string, string] | ['NOTICE', string]

interface Relay {
  repo: DomainRepository
  outbox: Pick<Outbox, 'receive'>
  log: FastifyBaseLogger
  // The client's, behind the proxy.
  ip?: string
}

// A NIP-01 relay that takes the gift wraps sent to the domain keys and serves
// nothing: the one way in for the mail the domains send.
export function registerRelayRoutes(
  app: FastifyInstance,
  repo: DomainRepository,
  outbox: Pick<Outbox, 'receive'>,
): void {
  app.register(websocket, { options: SOCKET_OPTIONS })
  app.register(async (instance) => {
    // Fastify's own HEAD route would call the handler without a socket.
    instance.get('/', { websocket: true, exposeHeadRoute: false }, (socket, request) => {
      // A websocket injected in tests has no socket to read the address of.
      const relay = { repo, outbox, log: request.log, ip: request.socket ? request.ip : undefined }
      socket.on('message', (data) => {
        void answer(relay, String(data)).then((reply) => {
          if (socket.bufferedAmount > MAX_UNREAD_BYTES) socket.terminate()
          else if (reply) socket.send(JSON.stringify(reply))
        })
      })
    })
  })
}

async function answer(relay: Relay, message: string): Promise<Reply | null> {
  let parsed: unknown
  try {
    parsed = JSON.parse(message)
  } catch {
    parsed = null
  }
  if (!Array.isArray(parsed)) return ['NOTICE', 'invalid: not a NIP-01 message']

  const [type, value] = parsed
  if (type === 'EVENT') return take(relay, value)
  if (type === 'REQ') return ['CLOSED', String(value), 'blocked: this relay only takes the mail to send']
  if (type === 'CLOSE') return null
  return ['NOTICE', 'invalid: this relay only takes EVENT messages']
}

async function take({ repo, outbox, log, ip }: Relay, value: unknown): Promise<Reply> {
  const wrap = asNostrEvent(value)
  if (!wrap) return ['NOTICE', 'invalid: not an event']
  const bridgePubkey = findTagValue(wrap.tags, 'p')
  // The outbox writes down the emails it refuses itself.
  const refuse = (reason: string): Reply => {
    log.info({ wrapId: wrap.id, kind: wrap.kind, addressedTo: bridgePubkey ?? null, reason }, 'Refused an event')
    return ['OK', wrap.id, false, reason]
  }
  if (!verifyEvent(wrap)) return refuse('invalid: bad id or signature')
  if (wrap.kind !== GIFT_WRAP_KIND) return refuse('blocked: this relay only takes gift wraps')
  const dateProblem = checkWrapDate(wrap)
  if (dateProblem) return refuse(`invalid: ${dateProblem}`)

  try {
    if (!bridgePubkey || !(await repo.findDomainByBridgePubkey(bridgePubkey))) {
      return refuse('blocked: not addressed to a domain of this server')
    }
    const refusal = await outbox.receive(wrap, bridgePubkey, ip)
    return refusal ? ['OK', wrap.id, false, refusal] : ['OK', wrap.id, true, '']
  } catch (error) {
    log.error({ wrapId: wrap.id, error }, 'A gift wrap could not be queued')
    // Nostr Mail clients send a rate-limited event again later, and give up on an error.
    return ['OK', wrap.id, false, 'rate-limited: the email cannot be taken now, try again later']
  }
}
