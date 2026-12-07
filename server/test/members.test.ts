import { npubEncode } from 'nostr-tools/nip19'
import { expect, test } from 'vitest'
import { buildApp } from '../src/app.js'
import { branchLookup } from '../src/members.js'
import { NO_QUOTAS } from '../src/quotas.js'
import type { Quotas } from '../src/types.js'
import {
  API_HOST,
  apiConfig,
  FakeDns,
  FakeRelayNetwork,
  MemoryDomainRepository,
  request,
  settingsStore,
  signer,
} from './helpers.js'

const DAY_MS = 24 * 3600_000

async function setup(quotas: Partial<Quotas> = {}) {
  const repo = new MemoryDomainRepository()
  const admin = signer()
  const settings = settingsStore(repo, { quotas: { ...NO_QUOTAS, ...quotas } })
  const config = { ...apiConfig, adminPubkeys: [admin.pubkey] }
  const app = buildApp(repo, config, new FakeDns(), new FakeRelayNetwork(), settings)
  const alice = signer()
  await repo.addMember(alice.pubkey, admin.pubkey, null)
  return { repo, app, admin, alice }
}

// Moves the day a member joined back.
async function age(repo: MemoryDomainRepository, pubkey: string, days: number) {
  const member = await repo.findMember(pubkey)
  if (member) member.joinedAt = new Date(Date.now() - days * DAY_MS).toISOString()
}

test('an admin and a member each bring a key in, by npub or hex, once', async () => {
  const { app, admin, alice } = await setup()
  const [bob, carol] = [signer().pubkey, signer().pubkey]

  const byAdmin = await request(app, admin, 'PUT', `/members/${npubEncode(bob)}`)
  const byMember = await request(app, alice, 'PUT', `/members/${carol}`)
  const again = await request(app, alice, 'PUT', `/members/${bob}`)

  expect(byAdmin.statusCode).toBe(201)
  expect(byAdmin.json()).toEqual({ member: { pubkey: bob, invitedBy: admin.pubkey, joinedAt: expect.any(String) } })
  expect(byMember.json().member).toMatchObject({ pubkey: carol, invitedBy: alice.pubkey })
  expect(again.statusCode).toBe(409)
  expect(again.json()).toEqual({ error: 'already_member' })

  await app.close()
})

test('a member invites after some days, so many keys, and an admin any number at once', async () => {
  const { repo, app, admin, alice } = await setup({ invitations: 2, daysBeforeInviting: 30 })
  const invite = (user = alice) => request(app, user, 'PUT', `/members/${signer().pubkey}`)

  await age(repo, alice.pubkey, 29)
  const early = await invite()
  await age(repo, alice.pubkey, 31)
  const invited = [await invite(), await invite()]
  await repo.blockKey(invited[0].json().member.pubkey)
  const over = await invite()
  const byAdmin = [await invite(admin), await invite(admin), await invite(admin)]

  expect([early.statusCode, early.json()]).toEqual([403, { error: 'invitation_too_early' }])
  expect(invited.map((response) => response.statusCode)).toEqual([201, 201])
  expect([over.statusCode, over.json()]).toEqual([403, { error: 'invitation_limit' }])
  expect(byAdmin.map((response) => response.statusCode)).toEqual([201, 201, 201])

  await app.close()
})

test('a key that is no member, or is blocked, invites nobody', async () => {
  const { repo, app, alice } = await setup()
  const target = signer().pubkey

  const stranger = await request(app, signer(), 'PUT', `/members/${target}`)
  const unsigned = await app.inject({ method: 'PUT', url: `/members/${target}`, headers: { host: API_HOST } })
  await repo.blockKey(alice.pubkey)
  const blocked = await request(app, alice, 'PUT', `/members/${target}`)

  expect([stranger.statusCode, stranger.json()]).toEqual([403, { error: 'not_member' }])
  expect(unsigned.statusCode).toBe(401)
  expect([blocked.statusCode, blocked.json()]).toEqual([403, { error: 'key_blocked' }])
  expect(await repo.findMember(target)).toBeNull()

  await app.close()
})

test('something that is not a key, an admin or a blocked key is not invited', async () => {
  const { repo, app, admin, alice } = await setup()
  const banned = signer().pubkey
  await repo.blockKey(banned)

  const answers = []
  for (const target of ['alice@example.com', admin.pubkey, banned]) {
    const response = await request(app, alice, 'PUT', `/members/${target}`)
    answers.push([response.statusCode, response.json().error])
  }

  expect(answers).toEqual([
    [400, 'invalid_pubkey'],
    [400, 'admin_key'],
    [403, 'key_blocked'],
  ])
  expect(repo.members.size).toBe(1)

  await app.close()
})

test('a member sees whom it invited and when it may invite, and nobody sees who invited them', async () => {
  const { repo, app, admin, alice } = await setup({ invitations: 5, daysBeforeInviting: 30 })
  const bob = signer()
  await age(repo, alice.pubkey, 40)
  await request(app, alice, 'PUT', `/members/${bob.pubkey}`)

  const [ofAlice, ofBob, ofAdmin] = [
    await request(app, alice, 'GET', '/account'),
    await request(app, bob, 'GET', '/account'),
    await request(app, admin, 'GET', '/account'),
  ]

  const { membership } = ofAlice.json()
  expect(membership.invited).toEqual([{ pubkey: bob.pubkey, joinedAt: expect.any(String) }])
  expect(Date.parse(membership.invitesFrom) - Date.parse(membership.joinedAt)).toBe(30 * DAY_MS)
  expect(ofBob.json().membership.invited).toEqual([])
  expect(ofBob.body).not.toContain(alice.pubkey)
  expect(ofAdmin.json()).toMatchObject({ admin: true, membership: null })

  await app.close()
})

test('a delay past the last date there is keeps members from inviting', async () => {
  const { app, alice } = await setup({ daysBeforeInviting: Number.MAX_SAFE_INTEGER })

  const invited = await request(app, alice, 'PUT', `/members/${signer().pubkey}`)
  const account = await request(app, alice, 'GET', '/account')

  expect(invited.json()).toEqual({ error: 'invitation_too_early' })
  expect(account.statusCode).toBe(200)

  await app.close()
})

test('an admin blocks a member alone, or with everyone it brought in', async () => {
  const { repo, app, admin, alice } = await setup()
  const [bob, carol, dave] = [signer().pubkey, signer().pubkey, signer().pubkey]
  await repo.addMember(bob, alice.pubkey, null)
  await repo.addMember(carol, bob, null)
  await repo.addMember(dave, admin.pubkey, null)

  const overview = await request(app, admin, 'GET', '/admin/domains')
  await request(app, admin, 'PUT', `/admin/blocked-keys/${alice.pubkey}`)
  const alone = [...repo.blockedKeys.keys()]
  const cut = await request(app, admin, 'PUT', `/admin/blocked-keys/${npubEncode(alice.pubkey)}/branch`)

  expect(
    overview.json().members.map(({ pubkey, broughtIn }: { pubkey: string; broughtIn: number }) => [pubkey, broughtIn]),
  ).toEqual([
    [alice.pubkey, 2],
    [bob, 1],
    [carol, 0],
    [dave, 0],
  ])
  expect(alone).toEqual([alice.pubkey])
  expect(cut.statusCode).toBe(200)
  expect(cut.json().blockedKeys.map(({ pubkey }: { pubkey: string }) => pubkey)).toEqual([alice.pubkey, bob, carol])
  expect([...repo.blockedKeys.keys()]).toEqual([alice.pubkey, bob, carol])
  expect(repo.members.size).toBe(4)

  await app.close()
})

test('only an admin cuts a branch, and never the one of an admin', async () => {
  const { repo, app, admin, alice } = await setup()

  const byMember = await request(app, alice, 'PUT', `/admin/blocked-keys/${signer().pubkey}/branch`)
  const ofAdmin = await request(app, admin, 'PUT', `/admin/blocked-keys/${admin.pubkey}/branch`)
  const invalid = await request(app, admin, 'PUT', '/admin/blocked-keys/alice/branch')

  expect([byMember.statusCode, byMember.json()]).toEqual([403, { error: 'not_admin' }])
  expect([ofAdmin.statusCode, ofAdmin.json()]).toEqual([400, { error: 'admin_key' }])
  expect([invalid.statusCode, invalid.json()]).toEqual([400, { error: 'invalid_pubkey' }])
  expect(repo.blockedKeys.size).toBe(0)

  await app.close()
})

test('a branch leaves out a member who became an admin, and ends on a loop', () => {
  const member = (pubkey: string, invitedBy: string) => ({ pubkey, invitedBy, joinedAt: '' })
  const members = [member('b', 'a'), member('c', 'b'), member('a', 'c'), member('admin', 'b'), member('d', 'admin')]

  const branchOf = branchLookup(members, ['admin'])

  expect(branchOf('a')).toEqual(['b', 'c'])
  expect(branchOf('b')).toEqual(['c', 'a'])
  expect(branchOf('d')).toEqual([])
})
