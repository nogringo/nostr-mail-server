import { npubEncode } from 'nostr-tools/nip19'
import { expect, test, vi } from 'vitest'
import { buildApp } from '../src/app.js'
import { rankRequests } from '../src/members.js'
import type { PushNotice } from '../src/push.js'
import { NO_QUOTAS } from '../src/quotas.js'
import type { Quotas } from '../src/types.js'
import {
  apiConfig,
  connectDomain,
  FakeDns,
  FakeRelayNetwork,
  MemoryDomainRepository,
  openWrap,
  request,
  SENDING,
  type Signer,
  sendingDomain,
  settingsStore,
  signer,
} from './helpers.js'

async function setup(quotas: Partial<Quotas> = {}) {
  const repo = new MemoryDomainRepository()
  const network = new FakeRelayNetwork()
  const admin = signer()
  const otherAdmin = signer()
  const settings = settingsStore(repo, { quotas: { ...NO_QUOTAS, ...quotas } })
  const config = { ...apiConfig, adminPubkeys: [admin.pubkey, otherAdmin.pubkey] }
  // Each with how many wraps were published before it.
  const pushed: (PushNotice & { published: number })[] = []
  const notify = async (notice: PushNotice) => {
    pushed.push({ ...notice, published: network.published.length })
  }
  const app = buildApp(repo, config, new FakeDns(), network, settings, { notify })
  await sendingDomain(repo, 'example.com')

  // A key with an address it created.
  const user = async () => {
    const created = signer()
    const { pubkey } = created
    await repo.putCreatedAddress({ domain: 'example.com', localPart: pubkey, pubkeys: [pubkey], createdBy: pubkey })
    return created
  }
  const ask = (from: Signer, message: unknown = 'Hello') => request(app, from, 'POST', '/members/requests', { message })
  const emailsTo = ({ pubkey, sk }: Signer) =>
    network.published
      .filter(({ event }) => event.tags.some(([name, value]) => name === 'p' && value === pubkey))
      .map(({ event, ...sent }) => ({ ...sent, event, ...openWrap(event, sk) }))
  return { repo, app, network, admin, otherAdmin, user, ask, emailsTo, pushed }
}

test('a key asks once, and sees its request until an admin accepts it', async () => {
  const { app, admin, user, ask } = await setup()
  const alice = await user()

  const asked = await ask(alice, '  I am Alice  ')
  const again = await ask(alice)
  const waiting = await request(app, alice, 'GET', '/account')
  const listed = await request(app, admin, 'GET', '/admin/requests')
  await request(app, admin, 'PUT', `/members/${alice.pubkey}`)
  const accepted = await request(app, alice, 'GET', '/account')
  const asMember = await ask(alice)

  expect(asked.statusCode).toBe(201)
  expect(asked.json()).toEqual({
    request: { triedFrom: null, requestedAt: expect.any(String), refused: false, written: true },
  })
  expect([again.statusCode, again.json()]).toEqual([409, { error: 'already_requested' }])
  expect(waiting.json()).toMatchObject({ membership: null, request: asked.json().request })
  expect(listed.json()).toEqual({
    requests: [
      {
        pubkey: alice.pubkey,
        message: 'I am Alice',
        triedFrom: null,
        requestedAt: expect.any(String),
        addressSince: expect.any(String),
        followers: null,
      },
    ],
    total: 1,
  })
  expect(accepted.json()).toMatchObject({ membership: { invited: [] }, request: null })
  expect([asMember.statusCode, asMember.json()]).toEqual([409, { error: 'already_member' }])
  expect((await request(app, admin, 'GET', '/admin/requests')).json()).toEqual({ requests: [], total: 0 })

  await app.close()
})

test('each admin gets an email about a request, pushed to their phones, and answers it to the key', async () => {
  const { repo, app, network, admin, otherAdmin, user, ask, emailsTo, pushed } = await setup()
  const alice = await user()
  const address = `${alice.pubkey}@example.com`
  network.inboxRelays.set(admin.pubkey, ['wss://admin.example/'])
  const message = `Je suis Alice,\nenchant\u00e9e ${'\u20ac'.repeat(400)}`

  await ask(alice, message)
  await ask(alice, 'Again')
  await vi.waitFor(() => expect([emailsTo(admin).length, emailsTo(otherAdmin).length]).toEqual([1, 1]))

  const [{ relays, seal, rumor, event }] = emailsTo(admin)
  const [header, body] = rumor.content.split('\r\n\r\n')
  const text = Buffer.from(body, 'base64').toString()
  const subject = `Membership request from ${address}`
  expect([relays, seal.pubkey]).toEqual([['wss://admin.example/'], repo.domains.get('example.com')?.bridgePubkey])
  expect(header.split('\r\n')).toEqual(
    expect.arrayContaining([`To: <postmaster@example.com>`, `Reply-To: <${address}>`, `Subject: ${subject}`]),
  )
  expect(Math.max(...body.split('\r\n').map((line) => line.length))).toBe(76)
  expect(text).toContain(`\r\n${npubEncode(alice.pubkey)}\r\n`)
  expect(text).toContain(`\r\nhttps://${apiConfig.mxHost}/admin#requests\r\n`)
  expect(text.endsWith(`\r\n\r\n${message.replace('\n', '\r\n')}\r\n`)).toBe(true)
  // An admin without inbox relays has no phone to ring.
  expect(pushed).toMatchObject([
    {
      recipientPubkey: admin.pubkey,
      relays: ['wss://admin.example/'],
      wrap: { id: event.id },
      email: { from: { address: 'postmaster@example.com' }, subject },
    },
  ])
  expect(pushed[0].published).toBeLessThanOrEqual(network.published.findIndex((sent) => sent.event.id === event.id))

  await app.close()
})

test('the keys the admins name are told about a request too, once each, without becoming admins', async () => {
  const { app, network, admin, otherAdmin, user, ask, emailsTo, pushed } = await setup()
  const watcher = signer()
  network.inboxRelays.set(watcher.pubkey, ['wss://watcher.example/'])
  const requestWatchers = [npubEncode(watcher.pubkey), admin.pubkey]

  const changed = await request(app, admin, 'PATCH', '/admin/settings', { requestWatchers })
  await ask(await user())
  await vi.waitFor(() => expect(emailsTo(watcher)).toHaveLength(1))

  expect(changed.json().settings.requestWatchers).toEqual([watcher.pubkey, admin.pubkey])
  expect(emailsTo(watcher)[0].relays).toEqual(['wss://watcher.example/'])
  expect(pushed.map(({ recipientPubkey }) => recipientPubkey)).toEqual([watcher.pubkey])
  expect([emailsTo(admin).length, emailsTo(otherAdmin).length]).toEqual([1, 1])
  expect((await request(app, watcher, 'GET', '/admin/requests')).statusCode).toBe(403)

  await app.close()
})

test('each admin reads about a request in the language of their profile, and the new member too', async () => {
  const { app, network, admin, otherAdmin, user, ask, emailsTo, pushed } = await setup()
  const alice = await user()
  const address = `${alice.pubkey}@example.com`
  for (const key of [admin, alice]) network.inboxRelays.set(key.pubkey, [`wss://${key.pubkey}.example/`])
  network.languages.set(admin.pubkey, ['fr-FR', 'en'])
  network.languages.set(otherAdmin.pubkey, ['ko', 'en'])
  network.languages.set(alice.pubkey, ['fr'])

  await ask(alice)
  await vi.waitFor(() => expect([emailsTo(admin).length, emailsTo(otherAdmin).length]).toEqual([1, 1]))
  await request(app, admin, 'PUT', `/members/${alice.pubkey}`)
  await vi.waitFor(() => expect(emailsTo(alice)).toHaveLength(1))

  const [toAdmin, toOtherAdmin, toAlice] = [admin, otherAdmin, alice].map((key) => emailsTo(key)[0].rumor.content)
  const textOf = (content: string) => Buffer.from(content.split('\r\n\r\n')[1], 'base64').toString()
  expect(toAdmin).toContain(`\r\nSubject: ${address} demande =?UTF-8?Q?=C3=A0?= devenir membre\r\n`)
  expect(toAdmin).toContain('\r\nContent-Language: fr\r\n')
  expect(textOf(toAdmin)).toMatch(/^Cette clé demande à devenir membre de ce serveur :\r\n/)
  expect(textOf(toAdmin)).toContain(`\r\nPour lui écrire, répondez à cet e-mail : il part à ${address}.\r\n`)
  expect(toOtherAdmin).toContain(`\r\nSubject: Membership request from ${address}\r\n`)
  expect(toOtherAdmin).toContain('\r\nContent-Language: en\r\n')
  expect(textOf(toAlice)).toMatch(/^Vous êtes maintenant membre de ce serveur\.\r\n/)
  expect(pushed.map(({ recipientPubkey, email }) => [recipientPubkey, email.subject])).toEqual([
    [admin.pubkey, `${address} demande à devenir membre`],
    [alice.pubkey, 'Vous pouvez maintenant envoyer des e-mails'],
  ])

  await app.close()
})

test('the admins hear of a key that has no address left through the first domain', async () => {
  const { repo, app, admin, ask, emailsTo } = await setup()
  const alice = signer()
  await repo.addAttempt(alice.pubkey, 'deleted@example.com')

  await ask(alice)
  await vi.waitFor(() => expect(emailsTo(admin)).toHaveLength(1))

  const [{ rumor }] = emailsTo(admin)
  expect(rumor.content).toContain(`\r\nSubject: Membership request from ${npubEncode(alice.pubkey)}\r\n`)
  expect(rumor.content).not.toContain('Reply-To')

  await app.close()
})

test('a request is taken when the email to the admins fails', async () => {
  const { app, network, admin, otherAdmin, user, ask, emailsTo } = await setup()
  vi.spyOn(network, 'findInbox').mockRejectedValueOnce(new Error('The relays are down'))

  const asked = await ask(await user())
  await vi.waitFor(() => expect(emailsTo(otherAdmin)).toHaveLength(1))

  expect(asked.statusCode).toBe(201)
  expect(emailsTo(admin)).toEqual([])

  await app.close()
})

test('a key that asked gets an email from its domain once it is a member, refused before or not', async () => {
  const { repo, app, network, admin, user, ask, emailsTo, pushed } = await setup()
  const [alice, refused, member] = [await user(), await user(), signer()]
  await repo.addMember(member.pubkey, admin.pubkey, null)
  for (const from of [alice, refused]) {
    network.inboxRelays.set(from.pubkey, [`wss://${from.pubkey}.example/`])
    await ask(from)
  }
  await request(app, admin, 'DELETE', `/admin/requests/${refused.pubkey}`)

  await request(app, admin, 'PUT', `/members/${alice.pubkey}`)
  await request(app, admin, 'PUT', `/members/${alice.pubkey}`)
  await request(app, member, 'PUT', `/members/${refused.pubkey}`)
  await vi.waitFor(() => expect([emailsTo(alice).length, emailsTo(refused).length]).toEqual([1, 1]))

  const bridgePubkey = repo.domains.get('example.com')?.bridgePubkey
  expect([...emailsTo(alice), ...emailsTo(refused)].map(({ relays, authPubkey }) => [relays, authPubkey])).toEqual([
    [[`wss://${alice.pubkey}.example/`], bridgePubkey],
    [[`wss://${refused.pubkey}.example/`], bridgePubkey],
  ])
  const [{ seal, rumor }] = emailsTo(alice)
  expect([seal.pubkey, rumor.kind]).toEqual([bridgePubkey, 1301])
  expect(rumor.tags).toContainEqual(['mail-from', ''])
  expect(rumor.content).toMatch(/^From: example\.com <postmaster@example\.com>\r\n/)
  expect(rumor.content).toContain(`\r\nTo: <${alice.pubkey}@example.com>\r\n`)
  expect(pushed.map(({ recipientPubkey, email }) => [recipientPubkey, email.subject])).toEqual([
    [alice.pubkey, 'You can now send email'],
    [refused.pubkey, 'You can now send email'],
  ])

  await app.close()
})

test('a key that deleted its addresses is told at its npub address, where a domain is shared', async () => {
  const { repo, app, admin, user, ask, emailsTo } = await setup()
  const [unreachable, alice] = [await user(), await user()]
  for (const from of [unreachable, alice]) {
    await ask(from)
    await repo.deleteAddress('example.com', from.pubkey)
  }

  await request(app, admin, 'PUT', `/members/${unreachable.pubkey}`)
  await repo.setShared('example.com', 'everyone')
  await request(app, admin, 'PUT', `/members/${alice.pubkey}`)
  await vi.waitFor(() => expect(emailsTo(alice)).toHaveLength(1))

  expect(emailsTo(unreachable)).toEqual([])
  expect(emailsTo(alice)[0].rumor.content).toContain(`\r\nTo: <${npubEncode(alice.pubkey)}@example.com>\r\n`)

  await app.close()
})

test('a key that tried to send writes to the admins once, without an address it created, refused or not', async () => {
  const { repo, app, admin, ask } = await setup()
  const alice = signer()
  const triedFrom = `${npubEncode(alice.pubkey)}@example.com`
  await repo.addAttempt(alice.pubkey, triedFrom)
  const listed = (await request(app, admin, 'GET', '/admin/requests')).json()
  await request(app, admin, 'DELETE', `/admin/requests/${alice.pubkey}`)
  const refused = (await request(app, alice, 'GET', '/account')).json()

  const asked = await ask(alice, 'I am Alice')
  const again = await ask(alice)

  expect(listed.requests).toMatchObject([{ pubkey: alice.pubkey, message: null, triedFrom }])
  expect(refused.request).toMatchObject({ refused: true, written: false })
  expect(asked.json().request).toMatchObject({ refused: false, written: true })
  expect(again.json()).toEqual({ error: 'already_requested' })

  await app.close()
})

test('a key that tried to send is told at the address it used, unless that one is no longer its own', async () => {
  const { repo, app, network, admin } = await setup()
  const [alice, bob] = [signer(), signer()]
  const shared = [await sendingDomain(repo, 'a.example'), await sendingDomain(repo, 'b.example')]
  for (const { domain } of shared) await repo.setShared(domain, 'everyone')
  await repo.addAttempt(alice.pubkey, `${npubEncode(alice.pubkey)}@b.example`)
  await repo.addAttempt(bob.pubkey, 'deleted@b.example')

  await request(app, admin, 'PUT', `/members/${alice.pubkey}`)
  await vi.waitFor(() => expect(network.published).toHaveLength(1))
  await request(app, admin, 'PUT', `/members/${bob.pubkey}`)
  await vi.waitFor(() => expect(network.published).toHaveLength(2))

  const [toAlice, toBob] = network.published.map(({ event }, index) => openWrap(event, [alice, bob][index].sk).rumor)
  expect(toAlice.content).toContain(`\r\nTo: <${npubEncode(alice.pubkey)}@b.example>\r\n`)
  expect(toBob.content).toContain(`\r\nTo: <${npubEncode(bob.pubkey)}@a.example>\r\n`)

  await app.close()
})

test('a new member is told at no address of a domain where only the admins send', async () => {
  const { repo, app, admin, user, ask, emailsTo } = await setup()
  const [alice, bob] = [await user(), await user()]
  await ask(alice)
  await repo.addAttempt(bob.pubkey, `${bob.pubkey}@example.com`)
  await repo.setSending('example.com', 'admins')

  await request(app, admin, 'PUT', `/members/${alice.pubkey}`)
  const { domain } = await sendingDomain(repo, 'open.example')
  await repo.setShared(domain, 'everyone')
  await request(app, admin, 'PUT', `/members/${bob.pubkey}`)
  await vi.waitFor(() => expect(emailsTo(bob)).toHaveLength(1))

  expect(emailsTo(alice)).toEqual([])
  expect(emailsTo(bob)[0].rumor.content).toContain(`\r\nTo: <${npubEncode(bob.pubkey)}@open.example>\r\n`)

  await app.close()
})

test('a new member is told at no address of a domain whose SPF and DKIM records are missing', async () => {
  const { repo, app, admin, user, ask, emailsTo } = await setup()
  const [alice, bob] = [await user(), await user()]
  for (const from of [alice, bob]) await ask(from)
  await repo.recordChecks('example.com', { ...SENDING, dkim: { status: 'missing', found: [] } })

  await request(app, admin, 'PUT', `/members/${alice.pubkey}`)
  await connectDomain(repo, 'a.example')
  await sendingDomain(repo, 'b.example')
  for (const domain of ['a.example', 'b.example']) await repo.setShared(domain, 'everyone')
  await request(app, admin, 'PUT', `/members/${bob.pubkey}`)
  await vi.waitFor(() => expect(emailsTo(bob)).toHaveLength(1))

  expect(emailsTo(alice)).toEqual([])
  expect(emailsTo(bob)[0].rumor.content).toContain(`\r\nTo: <${npubEncode(bob.pubkey)}@b.example>\r\n`)

  await app.close()
})

test('a key invited without asking gets no email', async () => {
  const { app, admin, user, ask, emailsTo } = await setup()
  const [invited, alice] = [await user(), await user()]
  await ask(alice)

  await request(app, admin, 'PUT', `/members/${invited.pubkey}`)
  await request(app, admin, 'PUT', `/members/${alice.pubkey}`)
  await vi.waitFor(() => expect(emailsTo(alice)).toHaveLength(1))

  expect(emailsTo(alice)[0].rumor.content).toContain('You can now send email')
  expect(emailsTo(invited)).toEqual([])

  await app.close()
})

test('a refused key does not ask again, and a member may still invite it', async () => {
  const { repo, app, admin, user, ask } = await setup()
  const [alice, member] = [await user(), signer()]
  await repo.addMember(member.pubkey, admin.pubkey, null)
  await ask(alice)

  const refused = await request(app, admin, 'DELETE', `/admin/requests/${npubEncode(alice.pubkey)}`)
  const twice = await request(app, admin, 'DELETE', `/admin/requests/${alice.pubkey}`)
  const again = await ask(alice)
  const account = await request(app, alice, 'GET', '/account')
  const invited = await request(app, member, 'PUT', `/members/${alice.pubkey}`)

  expect(refused.statusCode).toBe(204)
  expect([twice.statusCode, twice.json()]).toEqual([404, { error: 'request_not_found' }])
  expect(again.json()).toEqual({ error: 'already_requested' })
  expect(account.json().request.refused).toBe(true)
  expect(invited.statusCode).toBe(201)
  expect(repo.requests.size).toBe(0)

  await app.close()
})

test('a request needs a message, an address the key created and a key that is not blocked', async () => {
  const { repo, app, admin, user, ask } = await setup()
  const [alice, banned, stranger] = [await user(), await user(), signer()]
  await repo.blockKey(banned.pubkey)
  await repo.putAddress({
    domain: 'example.com',
    localPart: 'given',
    pubkeys: [stranger.pubkey],
    createdBy: admin.pubkey,
  })

  for (const message of [undefined, 12, '   ', 'a'.repeat(501), 'a\0b']) {
    const response = await request(app, alice, 'POST', '/members/requests', { message })
    expect([response.statusCode, response.json()], String(message)).toEqual([400, { error: 'invalid_message' }])
  }
  expect((await request(app, alice, 'POST', '/members/requests')).json()).toEqual({ error: 'invalid_message' })
  expect((await ask(stranger)).json()).toEqual({ error: 'no_address' })
  expect((await ask(banned)).json()).toEqual({ error: 'key_blocked' })
  expect((await ask(admin)).json()).toEqual({ error: 'already_member' })
  expect(repo.requests.size).toBe(0)

  await app.close()
})

test('one IP address sends so many requests an hour, even all at once', async () => {
  vi.useFakeTimers({ toFake: ['Date'] })
  try {
    const { repo, app, user, ask } = await setup({ requestsPerIpPerHour: 2 })
    const users = [await user(), await user(), await user(), await user()]

    const answers = await Promise.all(users.map((from) => ask(from)))
    const refused = users[answers.findIndex((answer) => answer.statusCode === 429)]
    vi.setSystemTime(Date.now() + 3601_000)
    const later = await ask(refused)

    expect(answers.map((answer) => answer.statusCode).sort()).toEqual([201, 201, 429, 429])
    expect(answers.find((answer) => answer.statusCode === 429)?.json()).toEqual({ error: 'request_ip_quota' })
    expect(later.statusCode).toBe(201)
    expect(repo.requests.size).toBe(3)

    await app.close()
  } finally {
    vi.useRealTimers()
  }
})

test('the requests the admins and the members follow come first, blocked members left out', async () => {
  const { repo, app, network, admin, user, ask } = await setup()
  const [robot, alice, bob] = [await user(), await user(), await user()]
  const [member, banned] = [signer().pubkey, signer().pubkey]
  for (const from of [robot, alice, bob]) await ask(from)
  for (const pubkey of [member, banned]) await repo.addMember(pubkey, admin.pubkey, null)
  await repo.blockKey(banned)
  network.follows.set(admin.pubkey, [bob.pubkey])
  network.follows.set(member, [alice.pubkey, bob.pubkey])
  network.follows.set(banned, [robot.pubkey])
  network.follows.set(signer().pubkey, [robot.pubkey])

  const response = await request(app, admin, 'GET', '/admin/requests')

  const ranked = response
    .json()
    .requests.map((asked: { pubkey: string; followers: number }) => [asked.pubkey, asked.followers])
  expect(ranked).toEqual([
    [bob.pubkey, 2],
    [alice.pubkey, 1],
    [robot.pubkey, 0],
  ])

  await app.close()
})

test('as followed, a written request comes first, then the oldest address, then the oldest request', () => {
  const asked = (pubkey: string, addressSince: string | null, requestedAt: string, message: string | null = 'Hi') => ({
    pubkey,
    message,
    triedFrom: null,
    addressSince,
    requestedAt,
  })
  const requests = [
    asked('tried', '2026-01-01T00:00:00.000Z', '2026-01-01T00:00:00.000Z', null),
    asked('none', null, '2026-01-01T00:00:00.000Z'),
    asked('late', '2026-03-01T00:00:00.000Z', '2026-03-03T00:00:00.000Z'),
    asked('early', '2026-03-01T00:00:00.000Z', '2026-03-02T00:00:00.000Z'),
    asked('old', '2026-02-01T00:00:00.000Z', '2026-03-04T00:00:00.000Z'),
  ]

  expect(rankRequests(requests, null).map(({ pubkey }) => pubkey)).toEqual(['old', 'early', 'late', 'none', 'tried'])
})

test('the list shows the first hundred requests, and how many there are', async () => {
  const { repo, app, admin } = await setup()
  for (let index = 0; index < 101; index++) await repo.addRequest(signer().pubkey, 'Hi')

  const response = (await request(app, admin, 'GET', '/admin/requests')).json()

  expect([response.requests.length, response.total]).toEqual([100, 101])

  await app.close()
})

test('only an admin lists and refuses the requests', async () => {
  const { repo, app, user, ask } = await setup()
  const alice = await user()
  await ask(alice)

  const list = await request(app, alice, 'GET', '/admin/requests')
  const refuse = await request(app, alice, 'DELETE', `/admin/requests/${alice.pubkey}`)

  expect([list.statusCode, refuse.statusCode]).toEqual([403, 403])
  expect((await repo.findRequest(alice.pubkey))?.refused).toBe(false)

  await app.close()
})
