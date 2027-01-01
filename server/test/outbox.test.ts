import { createHash } from 'node:crypto'
import { npubEncode } from 'nostr-tools/nip19'
import type { NostrEvent } from 'nostr-tools/pure'
import { expect, test, vi } from 'vitest'
import { findMailbox } from '../src/address.js'
import { encryptBlob } from '../src/blossom.js'
import type { DeliveryResult, MailTransport } from '../src/delivery.js'
import { checkWrapDate, Outbox } from '../src/outbox.js'
import {
  connectDomain,
  domainConfig,
  FakeBlobStore,
  FakeRelayNetwork,
  jsonBytes,
  MemoryDomainRepository,
  openWrap,
  outboundWrap,
  type Signer,
  STRFRY_MAX_EVENT_BYTES,
  sendingDomain,
  settingsStore,
  signer,
} from './helpers.js'

const DOMAIN_SERVER = 'https://blossom.example.org'

interface Sent {
  domain: string
  mailFrom: string
  recipients: string[]
  message: string
}

class FakeTransport implements MailTransport {
  readonly sent: Sent[] = []
  readonly answers = new Map<string, DeliveryResult>()

  async deliver(domain: string, mailFrom: string, recipients: string[], message: Buffer) {
    this.sent.push({ domain, mailFrom, recipients, message: message.toString() })
    return new Map(
      recipients.map((recipient) => [
        recipient,
        this.answers.get(recipient) ?? { status: 'delivered' as const, response: '250 2.0.0 OK' },
      ]),
    )
  }
}

async function setup() {
  const repo = new MemoryDomainRepository()
  const network = new FakeRelayNetwork()
  const blobs = new FakeBlobStore()
  const transport = new FakeTransport()
  const logs: string[] = []
  const logger = { info: (_: object, message: string) => logs.push(message), error: () => {} }
  const settings = settingsStore(repo, { blossomServers: [DOMAIN_SERVER] })
  const outbox = new Outbox(repo, network, blobs, transport, settings, domainConfig.mxHost, logger)
  const alice = signer()
  const domain = await sendingDomain(repo, 'example.com', alice.pubkey)

  // Receives the wrap as the relay does, then delivers what is due.
  const receive = async (wrap: NostrEvent) => {
    await outbox.receive(wrap, domain.bridgePubkey)
    await outbox.deliverDue()
  }

  return { repo, network, blobs, transport, logs, outbox, domain, alice, receive, settings }
}

test('receive answers why a wrap is refused, the same to a copy that comes meanwhile or after', async () => {
  const { outbox, domain, alice } = await setup()
  const wrap = outboundWrap(alice, domain.bridgePubkey, { mailFrom: 'bob@example.com' })

  const answers = await Promise.all([
    outbox.receive(wrap, domain.bridgePubkey),
    outbox.receive(wrap, domain.bridgePubkey),
  ])

  const refusal = 'blocked: bob@example.com is not an address of the sender'
  expect(answers).toEqual(Array(2).fill(refusal))
  expect(await outbox.receive(wrap, domain.bridgePubkey)).toBe(refusal)
  expect(await outbox.receive(outboundWrap(alice, domain.bridgePubkey), domain.bridgePubkey)).toBeNull()
})

test('an email refused because its sender is no member asks the admins, once, and says so until they answer', async () => {
  const { repo, outbox, domain } = await setup()
  await repo.setShared('example.com', 'everyone')
  const bob = signer()
  const mailFrom = `${npubEncode(bob.pubkey)}@example.com`
  const wrap = outboundWrap(bob, domain.bridgePubkey, { mailFrom })
  const send = () => outbox.receive(wrap, domain.bridgePubkey, '192.0.2.1')
  const refusal = `blocked: ${mailFrom} only receives mail until a member of this server invites its key`

  const first = await send()
  const [request] = await repo.listRequests()
  const again = await send()
  await repo.addRequest(bob.pubkey, 'I am Bob')
  const written = await send()
  await repo.refuseRequest(bob.pubkey)
  const refused = await send()
  await repo.addMember(bob.pubkey, signer().pubkey, null)

  const asked = `${refusal}. The admins were asked to let it in`
  expect(first).toBe(`${asked}: tell them who you are on https://${domainConfig.mxHost}/dashboard`)
  expect(request).toMatchObject({ pubkey: bob.pubkey, message: null, triedFrom: mailFrom })
  expect([again, written, refused]).toEqual([first, asked, refusal])
  expect(await send()).toBeNull()
})

test('a refusal is in the language of the profile of the sender, and in English when it is slow to come', async () => {
  const { repo, network, outbox, domain } = await setup()
  await repo.setShared('example.com', 'everyone')
  const [bob, carol] = [signer(), signer()]
  network.languages.set(bob.pubkey, ['fr-FR'])
  const mailFrom = `${npubEncode(bob.pubkey)}@example.com`
  const send = (from: Signer, options: Parameters<typeof outboundWrap>[2]) =>
    outbox.receive(outboundWrap(from, domain.bridgePubkey, options), domain.bridgePubkey, '192.0.2.1')

  const notMember = await send(bob, { mailFrom })
  const tooMany = await send(bob, { rcptTo: Array.from({ length: 51 }, (_, index) => `r${index}@remote.example`) })
  const findInbox = vi.spyOn(network, 'findInbox').mockReturnValue(new Promise(() => {}))
  vi.useFakeTimers({ toFake: ['setTimeout'] })
  try {
    const slow = send(bob, { mailFrom })
    await vi.advanceTimersByTimeAsync(2000)
    expect(await slow).toMatch(/^blocked: .+ only receives mail until a member of this server invites its key\./)
  } finally {
    vi.useRealTimers()
    findInbox.mockRestore()
  }

  expect(notMember).toBe(
    `blocked: ${mailFrom} ne fait que recevoir des e-mails, jusqu'à ce qu'un membre de ce serveur invite sa clé. ` +
      `Une demande a été transmise aux admins : dites-leur qui vous êtes sur https://${domainConfig.mxHost}/dashboard`,
  )
  expect(tooMany).toBe('blocked: Un e-mail est relayé à 50 destinataires au plus')
  expect(await send(carol, { mailFrom: 'alice@example.com' })).toBe(
    'blocked: alice@example.com is not an address of the sender',
  )
})

test('the admins get one email about a key that tries to send, however many emails it sends at once', async () => {
  const { repo, network, blobs, transport, domain, settings } = await setup()
  await repo.setShared('example.com', 'everyone')
  const [admin, bob] = [signer(), signer()]
  const logger = { info: () => {}, error: () => {} }
  const { mxHost } = domainConfig
  const outbox = new Outbox(repo, network, blobs, transport, settings, mxHost, logger, [admin.pubkey])
  const mailFrom = `${npubEncode(bob.pubkey)}@example.com`
  const send = () =>
    outbox.receive(outboundWrap(bob, domain.bridgePubkey, { mailFrom }), domain.bridgePubkey, '192.0.2.1')

  await Promise.all([send(), send()])
  await send()
  await vi.waitFor(() => expect(network.published).toHaveLength(1))

  const { content } = openWrap(network.published[0].event, admin.sk).rumor
  expect(content).toContain(`\r\nReply-To: <${mailFrom}>\r\n`)
  expect(Buffer.from(content.split('\r\n\r\n')[1], 'base64').toString()).toContain('wrote no message')
})

test('trying to send counts in the requests of the IP address, and the other refusals ask nothing', async () => {
  const { repo, outbox, domain, settings } = await setup()
  await repo.setShared('example.com', 'everyone')
  await settings.update({ quotas: { requestsPerIpPerHour: 1 } })
  const [bob, carol, banned] = [signer(), signer(), signer()]
  await repo.blockKey(banned.pubkey)
  const send = (from: Signer, mailFrom = `${npubEncode(from.pubkey)}@example.com`) =>
    outbox.receive(outboundWrap(from, domain.bridgePubkey, { mailFrom }), domain.bridgePubkey, '192.0.2.1')

  expect(await send(banned)).toBe('blocked: This key is blocked on this server')
  expect(await send(carol, 'alice@example.com')).toBe('blocked: alice@example.com is not an address of the sender')
  expect(repo.requests.size).toBe(0)

  expect(await send(bob)).toContain('The admins were asked')
  expect(await send(bob)).toContain('The admins were asked')
  expect(await send(carol)).toMatch(/invites its key$/)
  expect([...repo.requests.keys()]).toEqual([bob.pubkey])
})

test('trying to send where only the admins do asks them nothing', async () => {
  const { repo, outbox, domain } = await setup()
  await repo.setShared('example.com', 'everyone')
  await repo.setSending('example.com', 'admins')
  const bob = signer()
  const mailFrom = `${npubEncode(bob.pubkey)}@example.com`

  const answer = await outbox.receive(
    outboundWrap(bob, domain.bridgePubkey, { mailFrom }),
    domain.bridgePubkey,
    '192.0.2.1',
  )

  expect(answer).toBe(`blocked: ${mailFrom} only receives mail: only the admins send from example.com`)
  expect(repo.requests.size).toBe(0)
})

test('a wrap that fails to be checked is taken when it comes again', async () => {
  const { repo, transport, alice, domain, receive } = await setup()
  const wrap = outboundWrap(alice, domain.bridgePubkey)
  vi.spyOn(repo, 'hasOutboundMessage').mockRejectedValueOnce(new Error('The database is down'))

  await expect(receive(wrap)).rejects.toThrow('The database is down')
  await receive(wrap)

  expect(transport.sent).toHaveLength(1)
})

test('the queued mail of a key blocked since fails', async () => {
  const { repo, transport, outbox, alice, domain, receive } = await setup()
  transport.answers.set('bob@remote.example', { status: 'deferred', response: '451 4.7.1 Greylisted' })
  const wrap = outboundWrap(alice, domain.bridgePubkey)
  await receive(wrap)

  await repo.blockKey(alice.pubkey)
  const bob = repo.outbound.get(wrap.id)?.recipients.get('bob@remote.example')
  if (bob) bob.nextAttemptAt = new Date(Date.now() - 1000)
  await outbox.deliverDue()

  expect(transport.sent).toHaveLength(1)
  expect(bob).toMatchObject({ status: 'failed', attempts: 2, response: 'This key is blocked on this server' })
})

test('a wrap from an address of the sender goes out DKIM signed, one transaction per recipient domain', async () => {
  const { repo, transport, alice, domain, receive } = await setup()
  const wrap = outboundWrap(alice, domain.bridgePubkey, {
    rcptTo: ['bob@remote.example', 'carol@remote.example', 'dave@other.example'],
  })

  await receive(wrap)

  expect(transport.sent.map(({ domain, recipients }) => [domain, recipients])).toEqual([
    ['remote.example', ['bob@remote.example', 'carol@remote.example']],
    ['other.example', ['dave@other.example']],
  ])
  const [{ mailFrom: envelopeFrom, message }] = transport.sent
  expect(envelopeFrom).toBe('alice@example.com')
  expect(message).toMatch(/^DKIM-Signature: [\s\S]*\bd=example\.com;[\s\S]*\bs=nostrmail;/)
  expect(message).toContain(
    '\r\nFrom: Alice <alice@example.com>\r\nTo: bob@remote.example\r\nSubject: Hi\r\n\r\nHello Bob\r\n',
  )

  const stored = repo.outbound.get(wrap.id)
  expect(stored?.wrap).toBeNull()
  expect([...(stored?.recipients.values() ?? [])].map(({ status, attempts }) => [status, attempts])).toEqual([
    ['delivered', 1],
    ['delivered', 1],
    ['delivered', 1],
  ])
})

test('a key sends to its daily quota of recipients, and refuses the mail that would go over', async () => {
  const { transport, alice, domain, outbox, receive, settings } = await setup()
  await settings.update({ quotas: { recipientsPerDay: 3 } })

  await receive(outboundWrap(alice, domain.bridgePubkey, { rcptTo: ['a@remote.example', 'b@remote.example'] }))
  const over = outboundWrap(alice, domain.bridgePubkey, { rcptTo: ['c@remote.example', 'd@remote.example'] })
  const answer = await outbox.receive(over, domain.bridgePubkey)
  await receive(outboundWrap(alice, domain.bridgePubkey, { rcptTo: ['c@remote.example'] }))

  expect(transport.sent.flatMap((sent) => sent.recipients)).toEqual([
    'a@remote.example',
    'b@remote.example',
    'c@remote.example',
  ])
  expect(answer).toBe('blocked: One key sends mail to 3 recipients a day at most')
})

test('one IP address sends mail to so many recipients an hour, every key together, and the rest waits', async () => {
  vi.useFakeTimers({ toFake: ['Date'] })
  try {
    const { repo, transport, outbox, alice, domain, settings } = await setup()
    await settings.update({ quotas: { recipientsPerIpPerHour: 3 } })
    const bob = signer()
    await repo.putAddress({
      domain: 'example.com',
      localPart: 'alice',
      pubkeys: [alice.pubkey, bob.pubkey],
      createdBy: signer().pubkey,
    })
    const to = (count: number) => Array.from({ length: count }, (_, index) => `r${index}@remote.example`)
    const over = outboundWrap(bob, domain.bridgePubkey, { rcptTo: to(2) })
    const tooMany = outboundWrap(bob, domain.bridgePubkey, { rcptTo: to(4) })

    expect(
      await outbox.receive(
        outboundWrap(alice, domain.bridgePubkey, { rcptTo: to(2) }),
        domain.bridgePubkey,
        '203.0.113.7',
      ),
    ).toBeNull()
    expect(await outbox.receive(over, domain.bridgePubkey, '203.0.113.7')).toBe(
      'rate-limited: One IP address sends mail to 3 recipients an hour at most, try again later',
    )
    expect(await outbox.receive(tooMany, domain.bridgePubkey, '198.51.100.4')).toBe(
      'blocked: One IP address sends mail to 3 recipients an hour at most',
    )
    vi.setSystemTime(Date.now() + 3601_000)
    expect(await outbox.receive(over, domain.bridgePubkey, '203.0.113.7')).toBeNull()
    expect(
      await outbox.receive(outboundWrap(bob, domain.bridgePubkey, { rcptTo: to(3) }), domain.bridgePubkey),
    ).toBeNull()
    await outbox.deliverDue()

    expect(transport.sent.map((sent) => sent.recipients.length)).toEqual([2, 2, 3])
    expect(repo.outbound.has(over.id)).toBe(true)
  } finally {
    vi.useRealTimers()
  }
})

test('emails sent together do not go over the quotas', async () => {
  const { transport, outbox, alice, domain, settings } = await setup()
  const sendTogether = (ip?: string) =>
    Promise.allSettled(
      Array.from({ length: 5 }, () =>
        outbox.receive(outboundWrap(alice, domain.bridgePubkey), domain.bridgePubkey, ip),
      ),
    )

  await settings.update({ quotas: { recipientsPerDay: 2 } })
  const byKey = await sendTogether()
  await settings.update({ quotas: { recipientsPerDay: null, recipientsPerIpPerHour: 3 } })
  const byIp = await sendTogether('203.0.113.7')
  await outbox.deliverDue()

  const refusal = 'blocked: One key sends mail to 2 recipients a day at most'
  expect(byKey.map((answer) => answer.status === 'fulfilled' && answer.value)).toEqual([
    null,
    null,
    refusal,
    refusal,
    refusal,
  ])
  expect(byIp.filter((answer) => answer.status === 'fulfilled' && answer.value === null)).toHaveLength(3)
  expect(transport.sent).toHaveLength(5)
})

// Holds back the mail to slow.example until it is released.
function holdSlow(transport: FakeTransport) {
  const held: (() => void)[] = []
  const deliver = transport.deliver.bind(transport)
  vi.spyOn(transport, 'deliver').mockImplementation(async (...args) => {
    if (args[0] === 'slow.example') await new Promise<void>((resolve) => held.push(resolve))
    return deliver(...args)
  })
  return held
}

test('a mail server that drags on holds back three emails of a sender, and nobody else', async () => {
  const { repo, transport, outbox, alice, domain } = await setup()
  const bob = signer()
  await repo.putAddress({ domain: 'example.com', localPart: 'bob', pubkeys: [bob.pubkey], createdBy: alice.pubkey })
  const held = holdSlow(transport)
  const fromAlice = (rcptTo: string) =>
    outbox.receive(outboundWrap(alice, domain.bridgePubkey, { rcptTo: [rcptTo] }), domain.bridgePubkey)

  for (const name of ['a', 'b', 'c', 'd']) await fromAlice(`${name}@slow.example`)
  await fromAlice('late@remote.example')
  const content = 'From: bob@example.com\r\n\r\nHello\r\n'
  await outbox.receive(
    outboundWrap(bob, domain.bridgePubkey, { mailFrom: 'bob@example.com', content }),
    domain.bridgePubkey,
  )

  await vi.waitFor(() => expect(transport.sent.map((sent) => sent.mailFrom)).toEqual(['bob@example.com']))
  expect(held).toHaveLength(3)

  held[0]()
  await vi.waitFor(() => expect(held).toHaveLength(4))
  held[1]()
  await vi.waitFor(() => expect(transport.sent.at(-1)?.recipients).toEqual(['late@remote.example']))
  for (const release of held) release()
  await outbox.deliverDue()

  expect(transport.sent.flatMap((sent) => sent.recipients).sort()).toEqual([
    'a@slow.example',
    'b@slow.example',
    'bob@remote.example',
    'c@slow.example',
    'd@slow.example',
    'late@remote.example',
  ])
})

test('stopping waits for the emails being sent, and starts no other', async () => {
  const { transport, outbox, alice, domain } = await setup()
  const held = holdSlow(transport)
  for (let count = 0; count < 4; count++) {
    const wrap = outboundWrap(alice, domain.bridgePubkey, { rcptTo: ['bob@slow.example'] })
    await outbox.receive(wrap, domain.bridgePubkey)
  }
  await vi.waitFor(() => expect(held).toHaveLength(3))

  const stopped = outbox.stop()
  for (const release of held) release()
  await stopped

  expect(transport.sent).toHaveLength(3)
})

test('an outbox that stops waits 30 seconds at most for a mail server that drags on', async () => {
  const { transport, outbox, alice, domain } = await setup()
  const held = holdSlow(transport)
  await outbox.receive(outboundWrap(alice, domain.bridgePubkey, { rcptTo: ['bob@slow.example'] }), domain.bridgePubkey)
  await vi.waitFor(() => expect(held).toHaveLength(1))

  vi.useFakeTimers({ toFake: ['setTimeout'] })
  try {
    const stopped = vi.fn()
    const stopping = outbox.stop().then(stopped)
    await vi.advanceTimersByTimeAsync(29_000)
    expect(stopped).not.toHaveBeenCalled()

    await vi.advanceTimersByTimeAsync(1000)
    await stopping
  } finally {
    vi.useRealTimers()
  }
})

test('an email whose outcome cannot be written down is not sent again at once', async () => {
  const { repo, transport, alice, domain, receive } = await setup()
  vi.spyOn(repo, 'recordOutcomes').mockRejectedValue(new Error('The database is down'))

  await receive(outboundWrap(alice, domain.bridgePubkey))

  expect(transport.sent.length).toBeLessThanOrEqual(2)
})

test('a NUL in the answer of a mail server is left out', async () => {
  const { repo, transport, alice, domain, receive } = await setup()
  transport.answers.set('bob@remote.example', { status: 'delivered', response: '250 O\0K' })
  const wrap = outboundWrap(alice, domain.bridgePubkey)

  await receive(wrap)

  expect(repo.outbound.get(wrap.id)?.recipients.get('bob@remote.example')?.response).toBe('250 OK')
})

test('an address counts the mail it sends, once each', async () => {
  const { repo, transport, alice, domain, receive } = await setup()
  const wrap = outboundWrap(alice, domain.bridgePubkey)

  await receive(wrap)
  await receive(wrap)

  expect(transport.sent).toHaveLength(1)
  expect((await repo.findAddress('example.com', 'alice'))?.sentCount).toBe(1)
})

test('the mail of an admin goes out from a free name, which then counts it and takes the replies', async () => {
  const { repo, network, blobs, transport, domain, settings } = await setup()
  const admin = signer()
  const logger = { info: () => {}, error: () => {} }
  const outbox = new Outbox(repo, network, blobs, transport, settings, domainConfig.mxHost, logger, [admin.pubkey])
  const mailFrom = 'hello@example.com'
  const content = `From: ${mailFrom}\r\nTo: bob@remote.example\r\nSubject: Hi\r\n\r\nHello Bob\r\n`

  const answer = await outbox.receive(
    outboundWrap(admin, domain.bridgePubkey, { mailFrom, content }),
    domain.bridgePubkey,
  )
  await outbox.deliverDue()

  expect(answer).toBeNull()
  expect(transport.sent).toMatchObject([{ mailFrom, message: expect.stringContaining('DKIM-Signature') }])
  expect((await repo.findAddress('example.com', 'hello'))?.sentCount).toBe(1)
  expect(await findMailbox(repo, domain, 'hello')).toMatchObject({ pubkeys: [admin.pubkey], enabled: true })
})

test('a refused wrap goes out when it comes again once its sender may send it', async () => {
  const { repo, transport, logs, domain, receive } = await setup()
  const bob = signer()
  const wrap = outboundWrap(bob, domain.bridgePubkey, { mailFrom: 'bob@example.com' })

  await receive(wrap)
  await receive(wrap)
  expect(transport.sent).toEqual([])
  expect(logs).toEqual(['Refused an email', 'Refused an email'])

  await repo.putAddress({ domain: 'example.com', localPart: 'bob', pubkeys: [bob.pubkey], createdBy: 'f'.repeat(64) })
  await receive(wrap)
  await receive(wrap)
  expect(transport.sent).toHaveLength(1)
})

test('a domain without SPF and DKIM refuses to send', async () => {
  const { repo, network, blobs, transport, alice } = await setup()
  const domain = await connectDomain(repo, 'quiet.example')
  const outbox = new Outbox(repo, network, blobs, transport, settingsStore(repo), domainConfig.mxHost, {
    info() {},
    error() {},
  })
  const wrap = outboundWrap(alice, domain.bridgePubkey, { mailFrom: 'alice@quiet.example' })

  const answer = await outbox.receive(wrap, domain.bridgePubkey)
  await outbox.deliverDue()

  expect(transport.sent).toEqual([])
  expect(answer).toContain('does not send mail until its SPF and DKIM records are found')
})

test('an email whose From is not the sender fails without being sent', async () => {
  const { repo, transport, alice, domain, receive } = await setup()
  const wrap = outboundWrap(alice, domain.bridgePubkey, { content: 'From: ceo@example.com\r\n\r\nPay this\r\n' })

  await receive(wrap)

  expect(transport.sent).toEqual([])
  const [recipient] = repo.outbound.get(wrap.id)?.recipients.values() ?? []
  expect(recipient).toMatchObject({
    status: 'failed',
    response: 'ceo@example.com is not an address of the sender',
  })
})

test('the sender gets a delivery report from the domain key for the recipients refused for good', async () => {
  const { network, transport, alice, domain, receive } = await setup()
  network.inboxRelays.set(alice.pubkey, ['wss://inbox.alice.example/'])
  transport.answers.set('bob@remote.example', {
    status: 'failed',
    response: '550 5.1.1 <bob@remote.example>: Recipient address rejected',
  })
  transport.answers.set('busy@remote.example', { status: 'deferred', response: '451 4.7.1 Greylisted' })
  const content =
    'From: Alice <alice@example.com>\nTo: bob@remote.example\nSubject: Hi\nMessage-ID: <1@alice>\n\nHello\n'
  const rcptTo = ['bob@remote.example', 'carol@remote.example', 'busy@remote.example']

  await receive(outboundWrap(alice, domain.bridgePubkey, { rcptTo, content }))

  expect(network.published.map(({ relays, authPubkey }) => [relays, authPubkey])).toEqual([
    [['wss://inbox.alice.example/'], domain.bridgePubkey],
  ])
  const { seal, rumor } = openWrap(network.published[0].event, alice.sk)
  expect(seal.pubkey).toBe(domain.bridgePubkey)
  expect(rumor.kind).toBe(1301)
  expect(rumor.tags).toEqual([
    ['email-id', expect.stringMatching(/^[0-9a-f]{64}$/)],
    ['mail-from', ''],
    ['from', 'MAILER-DAEMON@example.com'],
    ['subject', 'Undelivered Mail Returned to Sender'],
  ])
  const report = rumor.content
  expect(report).toMatch(/^From: Mail Delivery System <MAILER-DAEMON@example\.com>\r\n/)
  expect(report).toContain('\r\nTo: <alice@example.com>\r\n')
  expect(report).toContain('\r\nIn-Reply-To: <1@alice>\r\n')
  expect(report).toContain('Content-Type: multipart/report; report-type=delivery-status;')
  expect(report).toContain('<bob@remote.example>: 550 5.1.1 <bob@remote.example>: Recipient address rejected\r\n')
  expect(report).toMatch(/\r\nReporting-MTA: dns; mx\.example\.org\r\nArrival-Date: .+ \+0000\r\n/)
  expect(report).toContain(
    '\r\nFinal-Recipient: rfc822; bob@remote.example\r\nAction: failed\r\nStatus: 5.1.1\r\n' +
      'Diagnostic-Code: smtp; 550 5.1.1 <bob@remote.example>: Recipient address rejected\r\n',
  )
  expect(report).toContain('Content-Type: text/rfc822-headers\r\nContent-Transfer-Encoding: 8bit\r\n\r\nFrom: Alice')
  expect(report).not.toContain('carol@remote.example')
  expect(report).not.toContain('busy@remote.example')
})

test('a delivery report leaves the headers out when relays would refuse its wrap', async () => {
  const { network, transport, alice, domain, receive } = await setup()
  network.inboxRelays.set(alice.pubkey, ['wss://inbox.alice.example/'])
  transport.answers.set('bob@remote.example', { status: 'failed', response: '550 5.1.1 No such user' })
  const content = `From: alice@example.com\nSubject: Hi\nX-Long:${'\n y'.repeat(5500)}\n\nHello\n`

  await receive(outboundWrap(alice, domain.bridgePubkey, { rcptTo: ['bob@remote.example'], content }))

  const [{ event }] = network.published
  expect(jsonBytes(event)).toBeLessThanOrEqual(STRFRY_MAX_EVENT_BYTES)
  const report = openWrap(event, alice.sk).rumor.content
  expect(report).toContain('<bob@remote.example>: 550 5.1.1 No such user\r\n')
  expect(report).not.toContain('text/rfc822-headers')
})

test('the delivery report is written in the language of the profile of the sender', async () => {
  const { network, alice, domain, receive } = await setup()
  network.inboxRelays.set(alice.pubkey, ['wss://inbox.alice.example/'])
  network.languages.set(alice.pubkey, ['fr'])

  await receive(outboundWrap(alice, domain.bridgePubkey, { content: 'From: ceo@example.com\r\n\r\nPay this\r\n' }))

  const { rumor } = openWrap(network.published[0].event, alice.sk)
  expect(rumor.tags).toContainEqual(['subject', 'E-mail non distribué'])
  expect(rumor.content).toContain('\r\nContent-Language: fr\r\n')
})

test('a refusal of the server is reported to the sender too, without an SMTP diagnostic', async () => {
  const { network, alice, domain, receive } = await setup()
  network.inboxRelays.set(alice.pubkey, ['wss://inbox.alice.example/'])

  await receive(outboundWrap(alice, domain.bridgePubkey, { content: 'From: ceo@example.com\r\n\r\nPay this\r\n' }))

  const report = openWrap(network.published[0].event, alice.sk).rumor.content
  expect(report).toContain('<bob@remote.example>: ceo@example.com is not an address of the sender\r\n')
  expect(report).toContain('\r\nAction: failed\r\nStatus: 5.0.0\r\n\r\n--')
})

test('no report is written while every recipient gets the email or waits', async () => {
  const { network, transport, alice, domain, receive } = await setup()
  network.inboxRelays.set(alice.pubkey, ['wss://inbox.alice.example/'])
  transport.answers.set('busy@remote.example', { status: 'deferred', response: '451 4.7.1 Greylisted' })

  await receive(outboundWrap(alice, domain.bridgePubkey, { rcptTo: ['bob@remote.example', 'busy@remote.example'] }))

  expect(network.published).toEqual([])
})

test('a wrap seen again, even by a new process, is not sent twice', async () => {
  const { repo, network, blobs, transport, alice, domain, outbox, receive } = await setup()
  const wrap = outboundWrap(alice, domain.bridgePubkey)
  await receive(wrap)

  await outbox.receive(wrap, domain.bridgePubkey)
  const restarted = new Outbox(repo, network, blobs, transport, settingsStore(repo), domainConfig.mxHost, {
    info() {},
    error() {},
  })
  await restarted.receive(wrap, domain.bridgePubkey)
  await restarted.deliverDue()

  expect(transport.sent).toHaveLength(1)
})

test('a deferred recipient is tried again later, alone', async () => {
  const { repo, transport, alice, domain, outbox, receive } = await setup()
  transport.answers.set('busy@remote.example', { status: 'deferred', response: '451 4.7.1 Greylisted' })
  const wrap = outboundWrap(alice, domain.bridgePubkey, { rcptTo: ['bob@remote.example', 'busy@remote.example'] })

  await receive(wrap)
  const busy = repo.outbound.get(wrap.id)?.recipients.get('busy@remote.example')
  expect(busy).toMatchObject({ status: 'pending', attempts: 1, response: '451 4.7.1 Greylisted' })
  expect(busy?.nextAttemptAt.getTime()).toBeGreaterThan(Date.now() + 4 * 60_000)

  await outbox.deliverDue()
  expect(transport.sent).toHaveLength(1)

  transport.answers.clear()
  if (busy) busy.nextAttemptAt = new Date(Date.now() - 1000)
  await outbox.deliverDue()

  expect(transport.sent.map(({ recipients }) => recipients)).toEqual([
    ['bob@remote.example', 'busy@remote.example'],
    ['busy@remote.example'],
  ])
  expect(repo.outbound.get(wrap.id)?.wrap).toBeNull()
})

test('a recipient still deferred after four days fails', async () => {
  const { repo, transport, alice, domain, outbox, receive } = await setup()
  transport.answers.set('bob@remote.example', { status: 'deferred', response: 'connect ECONNREFUSED' })
  const wrap = outboundWrap(alice, domain.bridgePubkey)
  await receive(wrap)
  const stored = repo.outbound.get(wrap.id)
  const bob = stored?.recipients.get('bob@remote.example')
  if (stored && bob) {
    stored.receivedAt = new Date(Date.now() - 5 * 24 * 3600_000).toISOString()
    bob.nextAttemptAt = new Date(Date.now() - 1000)
  }

  await outbox.deliverDue()

  expect(bob).toMatchObject({
    status: 'failed',
    response: 'Gave up after 4 days: connect ECONNREFUSED',
  })
})

test('a large email is read on the server, or on the domain servers or the sender ones, and its blob then goes', async () => {
  const { repo, network, blobs, transport, outbox, alice, domain, receive } = await setup()
  const blobWrap = (mime: string) => {
    const blob = encryptBlob(Buffer.from(mime))
    const wrap = outboundWrap(alice, domain.bridgePubkey, {
      content: '',
      tags: [
        ['x', blob.sha256],
        ['encryption-algorithm', 'aes-gcm'],
        ['decryption-key', blob.key],
        ['decryption-nonce', blob.nonce],
      ],
    })
    return { blob, wrap }
  }

  const onServer = blobWrap('From: alice@example.com\nSubject: Big\n\nOn the server\n')
  await repo.addBlob(onServer.blob.sha256, onServer.blob.bytes, [alice.pubkey])
  await receive(onServer.wrap)
  expect(blobs.downloads).toEqual([])

  const onDomain = blobWrap('From: alice@example.com\nSubject: Big\n\nOn the domain server\n')
  blobs.store(DOMAIN_SERVER, onDomain.blob)
  await receive(onDomain.wrap)

  const onSender = blobWrap('From: alice@example.com\nSubject: Big\n\nOn the sender server\n')
  blobs.store('https://cdn.alice.example', onSender.blob)
  network.blossomServers.set(alice.pubkey, ['https://cdn.alice.example', DOMAIN_SERVER])
  await receive(onSender.wrap)

  expect(transport.sent.map(({ message }) => message.split('\r\n\r\n')[1])).toEqual([
    'On the server\r\n',
    'On the domain server\r\n',
    'On the sender server\r\n',
  ])
  expect(blobs.downloads.at(-1)).toEqual(['https://cdn.alice.example'])

  await outbox.tick()
  expect(repo.blobs.has(onServer.blob.sha256)).toBe(false)
})

test('a public email in a blob in the clear goes out as it is', async () => {
  const { repo, transport, alice, domain, receive } = await setup()
  const mime = Buffer.from('From: alice@example.com\nSubject: Public\n\nFor everyone\n')
  const sha256 = createHash('sha256').update(mime).digest('hex')
  await repo.addBlob(sha256, mime, [alice.pubkey])

  await receive(outboundWrap(alice, domain.bridgePubkey, { content: '', tags: [['x', sha256]] }))

  expect(transport.sent.map(({ message }) => message.split('\r\n\r\n')[1])).toEqual(['For everyone\r\n'])
})

test('a blob found nowhere waits for a retry', async () => {
  const { repo, transport, alice, domain, receive } = await setup()
  const wrap = outboundWrap(alice, domain.bridgePubkey, {
    content: '',
    tags: [
      ['x', 'a'.repeat(64)],
      ['encryption-algorithm', 'aes-gcm'],
      ['decryption-key', 'a2V5'],
      ['decryption-nonce', 'bm9uY2U='],
    ],
  })

  await receive(wrap)

  expect(transport.sent).toEqual([])
  expect(repo.outbound.get(wrap.id)?.recipients.get('bob@remote.example')).toMatchObject({
    status: 'pending',
    response: 'The email blob is on no Blossom server',
  })
})

test('a wrap may be dated up to six days back, and not in the future', async () => {
  const { alice, domain } = await setup()
  const now = Math.floor(Date.now() / 1000)
  const dated = (created_at: number) => checkWrapDate({ ...outboundWrap(alice, domain.bridgePubkey), created_at })

  expect(dated(now + 7200)).toBe('dated in the future')
  expect(dated(now - 7 * 24 * 3600)).toBe('dated too far back')
  expect(dated(now - 5 * 24 * 3600)).toBeNull()
})

test('messages that wait for nothing are pruned after a week', async () => {
  const { repo, alice, domain, outbox, receive } = await setup()
  const wrap = outboundWrap(alice, domain.bridgePubkey)
  await receive(wrap)
  const stored = repo.outbound.get(wrap.id)
  if (stored) stored.receivedAt = new Date(Date.now() - 8 * 24 * 3600_000).toISOString()

  await outbox.tick()
  await outbox.stop()

  expect(repo.outbound.size).toBe(0)
})
