import { randomBytes } from 'node:crypto'
import { copyFile, mkdtemp, readdir, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import pg from 'pg'
import { afterAll, beforeAll, describe, expect, test } from 'vitest'
import { importAccounts } from '../src/import.js'
import { migrate } from '../src/migrations.js'
import { generateKeyPair } from '../src/nostr.js'
import { PgDomainRepository } from '../src/repository.js'
import { newDomain, outboundWrap, SENDING, signer } from './helpers.js'

// Runs against a real Postgres when TEST_DATABASE_URL is set, inside a
// throwaway schema.
const databaseUrl = process.env.TEST_DATABASE_URL ?? ''

const ALICE = 'a'.repeat(64)
const BOB = 'b'.repeat(64)
const CAROL = 'c'.repeat(64)

function schemaUrl(schema: string): string {
  const url = new URL(databaseUrl)
  url.searchParams.set('options', `-c search_path=${schema}`)
  return url.toString()
}

describe.skipIf(!databaseUrl)('PgDomainRepository', () => {
  const schema = `test_${randomBytes(6).toString('hex')}`
  let admin: pg.Client
  let url: string
  let applied: string[]
  let repo: PgDomainRepository

  beforeAll(async () => {
    admin = new pg.Client({ connectionString: databaseUrl })
    await admin.connect()
    await admin.query(`create schema ${schema}`)

    url = schemaUrl(schema)
    applied = await migrate(url)
    repo = new PgDomainRepository(url)
  })

  afterAll(async () => {
    await repo?.close()
    await admin?.query(`drop schema ${schema} cascade`)
    await admin?.end()
  })

  test('applies the pending migrations once', async () => {
    expect(applied).toEqual([
      '001_create_domains.sql',
      '002_create_addresses.sql',
      '003_add_bridge_keys.sql',
      '004_add_blossom_servers.sql',
      '005_create_outbound.sql',
      '006_create_suspended_domains.sql',
      '007_create_abuse_reports.sql',
      '008_create_served_domains.sql',
      '009_create_server_key.sql',
      '010_add_bridge_bunker.sql',
      '011_create_allowed_keys.sql',
      '012_create_server_settings.sql',
      '013_add_service_settings.sql',
      '014_add_private_addresses.sql',
      '015_add_abuse_report_deletions.sql',
      '016_add_nip05_host.sql',
      '017_add_shared_domains.sql',
      '018_add_catch_all.sql',
      '019_add_address_enabled.sql',
      '020_add_quotas.sql',
      '021_add_address_keys.sql',
      '022_add_blobs.sql',
      '023_add_ip_quota.sql',
      '024_add_dnsbl_zones.sql',
      '025_drop_dead_relay.sql',
      '026_add_address_counts.sql',
      '027_create_blocked_senders.sql',
      '028_add_ip_sending_quota.sql',
      '029_add_blob_pins.sql',
      '030_drop_bridge_bunker.sql',
      '031_drop_retired_relays.sql',
      '032_drop_key_quotas.sql',
      '033_drop_registration.sql',
      '034_create_blocked_keys.sql',
      '035_drop_domain_owners.sql',
      '036_create_members.sql',
      '037_create_membership_requests.sql',
      '038_add_outbound_sender.sql',
      '039_add_min_name_length.sql',
      '040_drop_outbound_refusals.sql',
      '041_add_sending_attempts.sql',
      '042_add_request_watchers.sql',
      '043_split_message_size.sql',
      '044_raise_sent_message_size.sql',
      '045_add_allowlist.sql',
      '046_share_with_allowlist.sql',
      '047_replace_media_blossom_server.sql',
      '048_add_domain_sending.sql',
      '049_add_domain_creating.sql',
    ])
    expect(await migrate(url)).toEqual([])
  })

  test('creates a domain once, and remembers it as served', async () => {
    expect(await repo.hasServedDomain('example.com')).toBe(false)
    const created = await repo.createDomain(newDomain('example.com'))
    const again = await repo.createDomain(newDomain('example.com'))

    expect(again).toEqual(created)
    expect(created).toMatchObject({
      blossomServers: ['https://blossom.example.org'],
      nip05: 'server',
      shared: null,
      creating: 'users',
      sending: 'members',
      catchAllPubkey: null,
      checks: null,
      checkedAt: null,
    })
    expect(await repo.findDomain('example.com')).toEqual(created)
    expect(await repo.findDomainByBridgePubkey(created.bridgePubkey)).toEqual(created)
    expect(await repo.findDomain('unknown.example')).toBeNull()
    expect(await repo.findDomainByBridgePubkey(ALICE)).toBeNull()
    expect(await repo.hasServedDomain('example.com')).toBe(true)
  })

  test('two domains never share a bridge key', async () => {
    const taken = await repo.findDomain('example.com')

    await expect(
      repo.createDomain({ ...newDomain('copy.example'), bridgePubkey: taken?.bridgePubkey ?? '' }),
    ).rejects.toThrow(/domains_bridge_pubkey_unique/)
    expect(await repo.findDomain('copy.example')).toBeNull()
    expect(await repo.hasServedDomain('copy.example')).toBe(false)
  })

  test('records the checks of a domain, and who serves its NIP-05', async () => {
    const checked = await repo.recordChecks('example.com', SENDING)

    expect(checked?.checks).toEqual(SENDING)
    expect(checked?.checkedAt).toBeTypeOf('string')
    expect((await repo.setNip05Host('example.com', 'owner'))?.nip05).toBe('owner')
    expect((await repo.setNip05Host('example.com', 'server'))?.nip05).toBe('server')
    expect(await repo.recordChecks('unknown.example', SENDING)).toBeNull()
  })

  test('deletes a domain, still known as served', async () => {
    await repo.createDomain(newDomain('a.example'))

    expect((await repo.listDomains()).map((domain) => domain.domain)).toEqual(['a.example', 'example.com'])
    expect(await repo.deleteDomain('a.example')).toBe(true)
    expect(await repo.deleteDomain('a.example')).toBe(false)
    expect(await repo.findDomain('a.example')).toBeNull()
    expect(await repo.hasServedDomain('a.example')).toBe(true)
  })

  test('creates, repoints, lists and deletes addresses', async () => {
    const created = await repo.putAddress({
      domain: 'example.com',
      localPart: 'bob',
      pubkeys: [BOB],
      createdBy: ALICE,
    })
    expect(created).toEqual({
      domain: 'example.com',
      localPart: 'bob',
      pubkeys: [BOB],
      createdBy: ALICE,
      private: false,
      enabled: true,
      receivedCount: 0,
      blockedCount: 0,
      sentCount: 0,
      blockedSenders: [],
      createdAt: expect.any(String),
    })

    const repointed = await repo.putAddress({ ...created, pubkeys: [CAROL], private: true, enabled: false })
    expect(repointed).toEqual({ ...created, pubkeys: [CAROL], private: true, enabled: false })
    expect(await repo.findAddress('example.com', 'bob')).toEqual(repointed)
    const several = await repo.putAddress({ ...repointed, pubkeys: [CAROL, BOB] })
    expect(await repo.findAddress('example.com', 'bob')).toEqual({ ...several, pubkeys: [CAROL, BOB] })

    await repo.putAddress({ domain: 'example.com', localPart: 'alice', pubkeys: [ALICE], createdBy: ALICE })
    expect((await repo.listAddresses('example.com')).map((address) => address.localPart)).toEqual(['alice', 'bob'])

    expect(await repo.deleteAddress('example.com', 'alice')).toBe(true)
    expect(await repo.deleteAddress('example.com', 'alice')).toBe(false)
    expect(await repo.findAddress('example.com', 'alice')).toBeNull()
  })

  test('a deleted address waits until it is allowed, and the catch-all creates no deleted one', async () => {
    expect(await repo.listDeletedAddresses('example.com')).toEqual([
      { domain: 'example.com', localPart: 'alice', deletedAt: expect.any(String) },
    ])
    expect(await repo.isDeletedAddress('example.com', 'alice')).toBe(true)
    expect(await repo.claimAddress('example.com', 'alice', CAROL)).toBe(false)

    expect(await repo.claimAddress('example.com', 'alice+shop', CAROL)).toBe(true)
    expect(await repo.findAddress('example.com', 'alice+shop')).toMatchObject({
      localPart: 'alice+shop',
      pubkeys: [CAROL],
      createdBy: CAROL,
      private: true,
      enabled: true,
    })
    const bob = await repo.findAddress('example.com', 'bob')
    expect(await repo.claimAddress('example.com', 'bob', CAROL)).toBe(false)
    expect(await repo.findAddress('example.com', 'bob')).toEqual(bob)

    expect(await repo.deleteAddress('example.com', 'alice+shop')).toBe(true)
    expect(await repo.allowDeletedAddresses('example.com', 'alice')).toBe(1)
    expect(await repo.allowDeletedAddresses('example.com', 'alice')).toBe(0)
    expect(await repo.allowDeletedAddresses('example.com')).toBe(1)
    expect(await repo.listDeletedAddresses('example.com')).toEqual([])
  })

  test('counts the mail of an address and blocks senders on it, both kept until it is deleted', async () => {
    const news = { domain: 'example.com', localPart: 'news', pubkeys: [BOB], createdBy: ALICE }
    await repo.putAddress(news)
    for (const count of ['received', 'received', 'blocked', 'sent'] as const) {
      await repo.countMail('example.com', 'news', count)
    }
    await repo.countMail('example.com', 'nobody', 'sent')
    await repo.blockSender('example.com', 'news', 'spam.example')
    await repo.blockSender('example.com', 'news', 'a@promo.example')
    await repo.blockSender('example.com', 'news', 'spam.example')

    const kept = {
      receivedCount: 2,
      blockedCount: 1,
      sentCount: 1,
      blockedSenders: ['a@promo.example', 'spam.example'],
    }
    expect(await repo.findAddress('example.com', 'news')).toMatchObject(kept)
    expect(await repo.putAddress({ ...news, pubkeys: [CAROL] })).toMatchObject(kept)
    expect(await repo.unblockSender('example.com', 'news', 'spam.example')).toBe(true)
    expect(await repo.unblockSender('example.com', 'news', 'spam.example')).toBe(false)
    expect((await repo.listAddresses('example.com')).find((address) => address.localPart === 'news')).toMatchObject({
      blockedSenders: ['a@promo.example'],
    })

    expect(await repo.deleteAddress('example.com', 'news')).toBe(true)
    expect(await repo.allowDeletedAddresses('example.com', 'news')).toBe(1)
    expect(await repo.putAddress(news)).toMatchObject({ receivedCount: 0, sentCount: 0, blockedSenders: [] })
    await repo.deleteAddress('example.com', 'news')
    await repo.allowDeletedAddresses('example.com', 'news')
  })

  test('sets the key of the catch-all', async () => {
    expect((await repo.setCatchAll('example.com', BOB))?.catchAllPubkey).toBe(BOB)
    expect((await repo.findDomain('example.com'))?.catchAllPubkey).toBe(BOB)
    expect(await repo.setCatchAll('unknown.example', BOB)).toBeNull()
    await expect(repo.setCatchAll('example.com', 'npub1bob')).rejects.toThrow(/domains_catch_all_pubkey_hex/)
    expect((await repo.setCatchAll('example.com', null))?.catchAllPubkey).toBeNull()
  })

  test('an address needs a connected domain, a valid local part and hex pubkeys', async () => {
    const eve = { domain: 'example.com', localPart: 'eve', pubkeys: [CAROL], createdBy: ALICE }

    await expect(repo.putAddress({ ...eve, domain: 'unknown.example' })).rejects.toThrow(/foreign key/)
    await expect(repo.putAddress({ ...eve, localPart: 'Eve' })).rejects.toThrow(/addresses_local_part/)
    for (const pubkeys of [[], [CAROL, 'npub1carol']]) {
      await expect(repo.putAddress({ ...eve, pubkeys })).rejects.toThrow(/addresses_pubkeys_hex/)
    }
  })

  test('lists every domain with its address count, and the addresses that deliver to a key', async () => {
    await repo.createDomain(newDomain('empty.example'))
    await repo.createDomain(newDomain('a.example'))
    await repo.putAddress({ domain: 'a.example', localPart: 'team', pubkeys: [ALICE, BOB], createdBy: ALICE })

    const summaries = await repo.listDomains()
    const addresses = await repo.listKeyAddresses(BOB)

    expect(summaries.map(({ domain, addressCount }) => [domain, addressCount])).toEqual([
      ['a.example', 1],
      ['empty.example', 0],
      ['example.com', 1],
    ])
    expect(addresses.map(({ domain, localPart }) => `${localPart}@${domain}`)).toEqual([
      'team@a.example',
      'bob@example.com',
    ])
    expect(await repo.listKeyAddresses('d'.repeat(64))).toEqual([])
  })

  test('a key has a public address on a domain while one is enabled, not private and its own alone', async () => {
    const address = { domain: 'empty.example', localPart: 'carol', pubkeys: [CAROL], createdBy: ALICE }
    const isPublic = () => repo.hasPublicAddress('empty.example', CAROL)

    expect(await isPublic()).toBe(false)
    for (const hidden of [{ private: true }, { enabled: false }, { pubkeys: [CAROL, BOB] }]) {
      await repo.putAddress({ ...address, ...hidden })
      expect(await isPublic(), JSON.stringify(hidden)).toBe(false)
    }
    await repo.putAddress(address)
    expect(await isPublic()).toBe(true)
    expect(await repo.hasPublicAddress('a.example', CAROL)).toBe(false)
  })

  test('the addresses go away with the domain, the deleted ones too', async () => {
    await repo.putAddress({ domain: 'a.example', localPart: 'gone', pubkeys: [ALICE], createdBy: ALICE })
    await repo.deleteAddress('a.example', 'gone')
    await repo.deleteDomain('a.example')
    await repo.deleteDomain('empty.example')

    expect(await repo.listAddresses('a.example')).toEqual([])
    expect(await repo.listDeletedAddresses('a.example')).toEqual([])
  })

  test('blocks a key once and unblocks it', async () => {
    const blocked = await repo.blockKey(CAROL)

    expect(await repo.blockKey(CAROL)).toEqual(blocked)
    expect(blocked).toEqual({ pubkey: CAROL, blockedAt: expect.any(String) })
    expect(await repo.isBlockedKey(CAROL)).toBe(true)
    expect(await repo.listBlockedKeys()).toEqual([blocked])

    expect(await repo.unblockKey(CAROL)).toBe(true)
    expect(await repo.unblockKey(CAROL)).toBe(false)
    expect(await repo.isBlockedKey(CAROL)).toBe(false)
    expect(await repo.listBlockedKeys()).toEqual([])
  })

  test('adds each member once, within the limit of the key that invites it', async () => {
    const alice = await repo.addMember(ALICE, 'd'.repeat(64), null)
    expect(alice).toEqual({ pubkey: ALICE, invitedBy: 'd'.repeat(64), joinedAt: expect.any(String) })
    expect(await repo.findMember(ALICE)).toEqual(alice)
    expect(await repo.findMember(BOB)).toBeNull()
    expect(await repo.addMember(ALICE, BOB, null)).toBe('already_member')

    const together = await Promise.all(
      ['1', '2', '3', '4', '5'].map((digit) => repo.addMember(digit.repeat(64), ALICE, 2)),
    )
    expect(together.filter((member) => member === 'invitation_limit')).toHaveLength(3)
    expect(await repo.listMembers(ALICE)).toHaveLength(2)
    expect(await repo.listMembers()).toHaveLength(3)
    await expect(repo.addMember('npub1bob', ALICE, null)).rejects.toThrow(/members_pubkey_hex/)
  })

  test('an attempt to send asks without a message, which the key then writes once, refused or not', async () => {
    const trent = signer().pubkey
    const triedFrom = 'trent@example.com'
    expect(await repo.addAttempt(trent, triedFrom)).toBe(true)
    expect(await repo.addAttempt(trent, 'other@example.com')).toBe(false)
    expect(await repo.listRequests()).toEqual([
      { pubkey: trent, message: null, triedFrom, requestedAt: expect.any(String), addressSince: null },
    ])

    expect(await repo.refuseRequest(trent)).toBe(true)
    expect(await repo.addAttempt(trent, triedFrom)).toBe(false)
    expect(await repo.findRequest(trent)).toMatchObject({ triedFrom, refused: true, written: false })

    expect(await repo.addRequest(trent, 'I am Trent')).toBe(true)
    expect(await repo.findRequest(trent)).toMatchObject({ triedFrom, refused: false, written: true })
    expect(await repo.refuseRequest(trent)).toBe(true)
    expect(await repo.addRequest(trent, 'Again')).toBe(false)
    expect(await repo.listRequests()).toEqual([])
  })

  test('keeps one request per key, until the key becomes a member', async () => {
    const [eve, mallory] = ['e'.repeat(64), 'f'.repeat(64)]
    await repo.putAddress({ domain: 'example.com', localPart: 'eve', pubkeys: [eve], createdBy: eve })
    const address = await repo.findAddress('example.com', 'eve')

    expect(await repo.addRequest(eve, 'I am Eve')).toBe(true)
    expect(await repo.addRequest(eve, 'Again')).toBe(false)
    expect(await repo.addRequest(mallory, 'Hi')).toBe(true)
    expect(await repo.listRequests()).toEqual([
      {
        pubkey: eve,
        message: 'I am Eve',
        triedFrom: null,
        requestedAt: expect.any(String),
        addressSince: address?.createdAt,
      },
      { pubkey: mallory, message: 'Hi', triedFrom: null, requestedAt: expect.any(String), addressSince: null },
    ])

    await repo.blockKey(eve)
    expect((await repo.listRequests()).map(({ pubkey }) => pubkey)).toEqual([mallory])
    await repo.unblockKey(eve)

    expect(await repo.refuseRequest(mallory)).toBe(true)
    expect(await repo.refuseRequest(mallory)).toBe(false)
    expect(await repo.findRequest(mallory)).toEqual({
      triedFrom: null,
      requestedAt: expect.any(String),
      refused: true,
      written: true,
    })
    expect(await repo.addRequest(mallory, 'Again')).toBe(false)
    expect((await repo.listRequests()).map(({ pubkey }) => pubkey)).toEqual([eve])

    await repo.addMember(eve, ALICE, null)
    expect(await repo.findRequest(eve)).toBeNull()
    await repo.deleteAddress('example.com', 'eve')
    await repo.allowDeletedAddresses('example.com', 'eve')
  })

  test('holds the keys of the allowlist the admins chose, and of no other', async () => {
    const settings = await repo.findSettings()
    const url = 'https://lists.example.com/keys.txt'
    const listed = async () => [await repo.isListedKey(ALICE), await repo.isListedKey(BOB)]

    await repo.replaceListedKeys(url, [ALICE])
    expect(await listed()).toEqual([false, false])

    await repo.updateSettings({ ...settings, allowlistUrl: url })
    await repo.replaceListedKeys(url, [ALICE])
    expect(await listed()).toEqual([true, false])
    await repo.replaceListedKeys(url, [ALICE, BOB])
    await repo.updateSettings({ ...settings, allowlistUrl: url, dnsblZones: ['zen.dq.spamhaus.net'] })
    expect(await listed()).toEqual([true, true])
    await repo.replaceListedKeys(url, [BOB])
    expect(await listed()).toEqual([false, true])

    await repo.updateSettings({ ...settings, allowlistUrl: 'https://lists.example.com/others.txt' })
    await repo.replaceListedKeys(url, [ALICE, BOB])
    expect(await listed()).toEqual([false, false])
    await repo.updateSettings(settings)
  })

  test('a refused key is listed no more, even once it wrote to the admins', async () => {
    const settings = await repo.findSettings()
    const url = 'https://lists.example.com/keys.txt'
    const heidi = signer().pubkey
    await repo.updateSettings({ ...settings, allowlistUrl: url })
    await repo.replaceListedKeys(url, [heidi])

    await repo.addAttempt(heidi, 'heidi@example.com')
    expect(await repo.isListedKey(heidi)).toBe(true)
    await repo.refuseRequest(heidi)
    expect(await repo.isListedKey(heidi)).toBe(false)
    await repo.addRequest(heidi, 'I am Heidi')
    expect(await repo.findRequest(heidi)).toMatchObject({ refused: false })
    expect(await repo.isListedKey(heidi)).toBe(false)

    await repo.updateSettings(settings)
    await repo.addMember(heidi, ALICE, null)
  })

  test('sums the usage of a quota since a date, and prunes the old one', async () => {
    const hourAgo = new Date(Date.now() - 3600_000)
    await repo.addQuotaUsage('recipientsPerDay', 'example.com', 3)
    await repo.addQuotaUsage('recipientsPerDay', 'example.com', 4)
    await repo.addQuotaUsage('recipientsPerDay', 'other.example', 50)
    await repo.addQuotaUsage('addressesPerHour', 'example.com', 1)

    expect(await repo.countQuotaUsage('recipientsPerDay', 'example.com', hourAgo)).toBe(7)
    expect(await repo.countQuotaUsage('addressesPerHour', ALICE, hourAgo)).toBe(0)
    expect(await repo.countQuotaUsage('recipientsPerDay', 'example.com', new Date(Date.now() + 60_000))).toBe(0)

    expect(await repo.pruneQuotaUsage(hourAgo)).toBe(0)
    expect(await repo.pruneQuotaUsage(new Date(Date.now() + 60_000))).toBe(4)
    expect(await repo.countQuotaUsage('recipientsPerDay', 'example.com', hourAgo)).toBe(0)
  })

  test('starts with the defaults the environment variables had, then stores what an admin sets', async () => {
    const defaults = await repo.findSettings()
    expect(defaults).toEqual({
      maxReceivedMessageBytes: 50 * 1024 * 1024,
      maxSentMessageBytes: 34 * 1024 * 1024,
      maxBlobStorageBytes: 1024 * 1024 * 1024,
      blossomServers: ['https://blossom.nmail.li', 'https://nostr.download', 'https://blossom.ditto.pub'],
      domainRelay: null,
      domainBlossomServer: null,
      indexerRelays: ['wss://purplepag.es/', 'wss://user.kindpag.es/', 'wss://indexer.coracle.social/'],
      dnsblZones: [],
      requestWatchers: [],
      allowlistUrl: null,
      quotas: {
        minNameLength: 6,
        addressesPerHour: null,
        recipientsPerDay: null,
        addressesPerIpPerHour: null,
        recipientsPerIpPerHour: null,
        invitations: 5,
        daysBeforeInviting: 30,
        requestsPerIpPerHour: 3,
      },
    })

    const changed = {
      maxReceivedMessageBytes: 3 * 1024 * 1024,
      maxSentMessageBytes: 1024 * 1024,
      maxBlobStorageBytes: 5 * 1024 * 1024 * 1024,
      blossomServers: ['https://cdn.example.com/blossom'],
      domainRelay: 'wss://relay.example.com/',
      domainBlossomServer: 'https://mx.example.com',
      indexerRelays: ['wss://indexer.example.com/'],
      dnsblZones: ['zen.dq.spamhaus.net'],
      requestWatchers: [ALICE],
      allowlistUrl: 'https://lists.example.com/keys.txt',
      quotas: {
        minNameLength: 3,
        addressesPerHour: 5,
        recipientsPerDay: null,
        addressesPerIpPerHour: 20,
        recipientsPerIpPerHour: 100,
        invitations: null,
        daysBeforeInviting: 0,
        requestsPerIpPerHour: null,
      },
    }
    await repo.updateSettings(changed)
    expect(await repo.findSettings()).toEqual(changed)
    await repo.updateSettings(defaults)
  })

  test('queues a wrap once and lists its recipients while they are due', async () => {
    const bridgePubkey = (await repo.findDomain('example.com'))?.bridgePubkey ?? ''
    const wrap = outboundWrap(signer(), bridgePubkey)
    const recipients = ['b@remote.example', 'a@remote.example']

    await repo.addOutboundMessage({ wrapId: wrap.id, bridgePubkey, wrap, senderPubkey: ALICE, recipients })
    await repo.addOutboundMessage({
      wrapId: wrap.id,
      bridgePubkey,
      wrap,
      senderPubkey: BOB,
      recipients: ['c@remote.example'],
    })

    expect(await repo.hasOutboundMessage(wrap.id)).toBe(true)
    expect(await repo.listDueOutboundMessages(10)).toEqual([
      {
        wrapId: wrap.id,
        bridgePubkey,
        wrap: JSON.parse(JSON.stringify(wrap)),
        senderPubkey: ALICE,
        receivedAt: expect.any(String),
        recipients: [
          { address: 'a@remote.example', attempts: 0 },
          { address: 'b@remote.example', attempts: 0 },
        ],
      },
    ])
    expect(await repo.listDueOutboundMessages(10, { wrapIds: [wrap.id], senders: [] })).toEqual([])
    expect(await repo.listDueOutboundMessages(10, { wrapIds: [], senders: [ALICE] })).toEqual([])
    expect(await repo.listDueOutboundMessages(10, { wrapIds: ['other'], senders: [BOB] })).toHaveLength(1)

    await repo.recordOutcomes(
      wrap.id,
      new Map([
        ['a@remote.example', { status: 'delivered', response: '250 OK' }],
        [
          'b@remote.example',
          { status: 'pending', response: '451 Later', nextAttemptAt: new Date(Date.now() + 60_000) },
        ],
      ]),
    )
    expect(await repo.listDueOutboundMessages(10)).toEqual([])

    await admin.query(`update ${schema}.outbound_recipients set next_attempt_at = now()`)
    expect((await repo.listDueOutboundMessages(10)).map((message) => message.recipients)).toEqual([
      [{ address: 'b@remote.example', attempts: 1 }],
    ])

    await repo.recordOutcomes(wrap.id, new Map([['b@remote.example', { status: 'failed', response: '550 No' }]]))
    const stored = await admin.query(`select wrap, sender_pubkey from ${schema}.outbound_messages where wrap_id = $1`, [
      wrap.id,
    ])
    expect(stored.rows).toEqual([{ wrap: null, sender_pubkey: null }])
  })

  test('prunes the old messages that wait for nothing', async () => {
    const bridgePubkey = (await repo.findDomain('example.com'))?.bridgePubkey ?? ''
    const waiting = outboundWrap(signer(), bridgePubkey)
    await repo.addOutboundMessage({
      wrapId: waiting.id,
      bridgePubkey,
      wrap: waiting,
      senderPubkey: ALICE,
      recipients: ['a@remote.example'],
    })

    expect(await repo.pruneOutboundMessages(new Date(Date.now() - 60_000))).toBe(0)
    expect(await repo.pruneOutboundMessages(new Date(Date.now() + 60_000))).toBe(1)
    expect(await repo.hasOutboundMessage(waiting.id)).toBe(true)
  })

  test('keeps a blob while an email in it waits, then drops it once sent, or unclaimed after a while', async () => {
    const bridgePubkey = (await repo.findDomain('example.com'))?.bridgePubkey ?? ''
    const sent = 'd'.repeat(64)
    const unclaimed = 'e'.repeat(64)
    await repo.addBlob(sent, Buffer.from('mail'), [ALICE])
    await repo.addBlob(sent, Buffer.from('again'), [BOB])
    await repo.addBlob(unclaimed, Buffer.from('nothing'), [ALICE])
    const wrap = outboundWrap(signer(), bridgePubkey)
    const recipients = ['a@remote.example']
    await repo.addOutboundMessage({
      wrapId: wrap.id,
      bridgePubkey,
      wrap,
      senderPubkey: ALICE,
      recipients,
      blobSha256: sent,
    })
    const later = { status: 'pending' as const, response: 'No blob', nextAttemptAt: new Date(Date.now() + 60_000) }
    await repo.recordOutcomes(wrap.id, new Map([['a@remote.example', later]]))

    expect(await repo.findBlob(sent)).toEqual({
      sha256: sent,
      data: Buffer.from('mail'),
      uploadedAt: expect.any(String),
    })
    expect(await repo.countBlobBytes()).toBe(11)
    expect(await repo.wakeBlobRecipients(sent)).toBe(1)
    expect((await repo.listDueOutboundMessages(10)).map((message) => message.wrapId)).toContain(wrap.id)
    expect(await repo.pruneBlobs(new Date(Date.now() + 60_000))).toBe(1)
    expect(await repo.findBlob(unclaimed)).toBeNull()

    await repo.recordOutcomes(wrap.id, new Map([['a@remote.example', { status: 'delivered', response: '250 OK' }]]))
    expect(await repo.pruneBlobs(new Date(Date.now() - 60_000))).toBe(1)
    expect(await repo.findBlob(sent)).toBeNull()
    expect(await repo.findPin(sent, ALICE)).toBeNull()
  })

  test('pins a blob for each key once, and drops it with its last pin unless an email waits for it', async () => {
    const bridgePubkey = (await repo.findDomain('example.com'))?.bridgePubkey ?? ''
    const blob = 'f'.repeat(64)
    await repo.addBlob(blob, Buffer.from('mail'), [ALICE, BOB])
    const pinned = await repo.findPin(blob, ALICE)
    expect(pinned).toEqual(expect.any(String))
    await repo.pinBlob(blob, [ALICE, bridgePubkey])
    expect(await repo.findPin(blob, ALICE)).toBe(pinned)
    expect(await repo.findPin(blob, bridgePubkey)).toEqual(expect.any(String))
    expect(await repo.findPin(blob, CAROL)).toBeNull()

    expect(await repo.unpinBlob(blob, CAROL)).toBe(false)
    expect(await repo.unpinBlob(blob, ALICE)).toBe(true)
    expect(await repo.unpinBlob(blob, BOB)).toBe(true)
    expect(await repo.findPin(blob, ALICE)).toBeNull()
    const wrap = outboundWrap(signer(), bridgePubkey)
    await repo.addOutboundMessage({
      wrapId: wrap.id,
      bridgePubkey,
      wrap,
      senderPubkey: ALICE,
      recipients: ['a@remote.example'],
      blobSha256: blob,
    })
    expect(await repo.unpinBlob(blob, bridgePubkey)).toBe(true)
    expect(await repo.findBlob(blob)).not.toBeNull()

    await repo.recordOutcomes(wrap.id, new Map([['a@remote.example', { status: 'delivered', response: '250 OK' }]]))
    expect(await repo.pruneBlobs(new Date(Date.now() - 60_000))).toBe(1)
    await repo.addBlob(blob, Buffer.from('mail'), [ALICE])
    expect(await repo.unpinBlob(blob, ALICE)).toBe(true)
    expect(await repo.findBlob(blob)).toBeNull()
  })

  test('the outbound mail of a domain goes away with it', async () => {
    await repo.deleteDomain('example.com')

    const remaining = await admin.query(`select count(*)::int as count from ${schema}.outbound_messages`)
    expect(remaining.rows).toEqual([{ count: 0 }])
  })

  test('replacing the bridge key drops the outbound mail wrapped to the old one', async () => {
    const created = await repo.createDomain(newDomain('rekeyed.example'))
    const other = await repo.createDomain(newDomain('other.example'))
    const wrap = outboundWrap(signer(), created.bridgePubkey)
    const recipients = ['a@remote.example']
    await repo.addOutboundMessage({
      wrapId: wrap.id,
      bridgePubkey: created.bridgePubkey,
      wrap,
      senderPubkey: ALICE,
      recipients,
    })
    const replacement = generateKeyPair()

    const replaced = await repo.replaceBridgeKey('rekeyed.example', replacement)

    expect(replaced).toEqual({
      ...created,
      bridgePubkey: replacement.pubkey,
      bridgePrivateKey: replacement.privateKey,
    })
    expect(await repo.findDomain('rekeyed.example')).toEqual(replaced)
    expect(await repo.hasOutboundMessage(wrap.id)).toBe(false)
    expect(await repo.replaceBridgeKey('unknown.example', generateKeyPair())).toBeNull()
    await expect(repo.replaceBridgeKey('other.example', replacement)).rejects.toThrow(/domains_bridge_pubkey_unique/)
    expect(await repo.findDomain('other.example')).toEqual(other)

    await repo.deleteDomain('rekeyed.example')
    await repo.deleteDomain('other.example')
  })

  test('keeps an abuse report once per domain and message, newest first, until it is deleted', async () => {
    const message = Buffer.from('Subject: Spam\r\n\r\n\xff raw byte\r\n', 'latin1')
    const report = { mailFrom: 'spam@sender.example', from: 'Spam <spam@sender.example>', subject: 'Spam', message }
    await repo.addAbuseReport({ ...report, domain: 'example.com', emailId: 'one' })
    await repo.addAbuseReport({ ...report, domain: 'example.com', emailId: 'one' })
    await repo.addAbuseReport({ ...report, domain: 'other.example', emailId: 'one' })

    const listed = await repo.listAbuseReports()
    expect(listed.map((kept) => kept.domain)).toEqual(['other.example', 'example.com'])
    expect(listed[1]).toEqual({
      id: expect.any(Number),
      domain: 'example.com',
      mailFrom: 'spam@sender.example',
      from: 'Spam <spam@sender.example>',
      subject: 'Spam',
      size: message.length,
      receivedAt: expect.any(String),
    })
    expect(await repo.findAbuseMessage(listed[1].id)).toEqual(message)
    expect(await repo.findAbuseMessage(0)).toBeNull()

    expect(await repo.deleteAbuseReport(listed[1].id)).toBe(true)
    expect(await repo.deleteAbuseReport(listed[1].id)).toBe(false)
    expect(await repo.findAbuseMessage(listed[1].id)).toBeNull()
    expect(await repo.listAbuseReports()).toEqual([listed[0]])
  })

  test('lists the domains where only the admins create addresses', async () => {
    await repo.createDomain(newDomain('npub.example'))
    expect(await repo.listNpubOnlyDomains()).toEqual([])

    expect((await repo.setCreating('npub.example', 'admins'))?.creating).toBe('admins')
    expect(await repo.listNpubOnlyDomains()).toEqual(['npub.example'])

    await repo.setCreating('npub.example', 'users')
    expect(await repo.listNpubOnlyDomains()).toEqual([])
    await repo.deleteDomain('npub.example')
  })

  test('lists the domains where only the admins send, without those whose catch-all is the key', async () => {
    for (const domain of ['receive.example', 'caught.example']) {
      await repo.createDomain(newDomain(domain))
      await repo.recordChecks(domain, SENDING)
      expect((await repo.setSending(domain, 'admins'))?.sending).toBe('admins')
    }
    await repo.setCatchAll('caught.example', ALICE)

    expect(await repo.listReceiveOnlyDomains(ALICE)).toEqual(['receive.example'])
    expect(await repo.listReceiveOnlyDomains(CAROL)).toEqual(['caught.example', 'receive.example'])

    await repo.setSending('receive.example', 'members')
    expect(await repo.listReceiveOnlyDomains(ALICE)).toEqual([])
    for (const domain of ['receive.example', 'caught.example']) await repo.deleteDomain(domain)
  })

  test('lists the domains whose SPF and DKIM records were not found, whoever their catch-all is', async () => {
    await repo.createDomain(newDomain('unchecked.example'))
    await repo.setCatchAll('unchecked.example', ALICE)
    expect(await repo.listReceiveOnlyDomains(ALICE)).toEqual(['unchecked.example'])

    for (const record of ['spf', 'dkim']) {
      await repo.recordChecks('unchecked.example', { ...SENDING, [record]: { status: 'mismatch', found: [] } })
      expect(await repo.listReceiveOnlyDomains(ALICE), record).toEqual(['unchecked.example'])
    }

    await repo.recordChecks('unchecked.example', SENDING)
    expect(await repo.listReceiveOnlyDomains(ALICE)).toEqual([])
    await repo.deleteDomain('unchecked.example')
  })

  test('on a shared domain a key changes only the addresses it created, until an admin gives them other keys', async () => {
    await repo.createDomain(newDomain('shared.example'))
    expect((await repo.setShared('shared.example', 'everyone'))?.shared).toBe('everyone')
    expect(await repo.listSharedDomains(ALICE)).toEqual(['shared.example'])

    const member = { domain: 'shared.example', pubkeys: [ALICE], createdBy: ALICE }
    const zoe = await repo.putCreatedAddress({ ...member, localPart: 'zoe' })
    expect(zoe).toMatchObject({ ...member, localPart: 'zoe', private: false, enabled: true })
    await repo.putCreatedAddress({ ...member, localPart: 'alice' })
    await repo.putAddress({ domain: 'shared.example', localPart: 'carol', pubkeys: [CAROL], createdBy: CAROL })

    expect(await repo.putCreatedAddress({ ...member, localPart: 'zoe', private: true, enabled: false })).toEqual({
      ...zoe,
      private: true,
      enabled: false,
    })
    expect(await repo.putCreatedAddress({ ...member, localPart: 'carol' })).toBeNull()
    expect(await repo.putCreatedAddress({ ...member, pubkeys: [BOB], createdBy: BOB, localPart: 'zoe' })).toBeNull()

    await repo.putAddress({ ...member, localPart: 'zoe', createdBy: CAROL, private: false })
    expect((await repo.findAddress('shared.example', 'zoe'))?.createdBy).toBe(ALICE)
    await repo.putAddress({ ...member, localPart: 'zoe', pubkeys: [CAROL], createdBy: CAROL })
    expect((await repo.findAddress('shared.example', 'zoe'))?.createdBy).toBe(CAROL)

    expect(await repo.deleteAddress('shared.example', 'carol', ALICE)).toBe(false)
    expect(await repo.deleteAddress('shared.example', 'alice', ALICE)).toBe(true)

    await repo.setShared('shared.example', null)
    expect(await repo.listSharedDomains(ALICE)).toEqual([])
    await repo.deleteDomain('shared.example')
  })

  test('a domain shared with the allowlist is shared with its keys only', async () => {
    const settings = await repo.findSettings()
    const url = 'https://lists.example.com/keys.txt'
    await repo.updateSettings({ ...settings, allowlistUrl: url })
    await repo.replaceListedKeys(url, [ALICE])
    await repo.createDomain(newDomain('listed.example'))
    await repo.createDomain(newDomain('open.example'))
    await repo.setShared('open.example', 'everyone')

    expect((await repo.setShared('listed.example', 'allowlist'))?.shared).toBe('allowlist')
    expect(await repo.listSharedDomains(ALICE)).toEqual(['listed.example', 'open.example'])
    expect(await repo.listSharedDomains(BOB)).toEqual(['open.example'])

    await repo.deleteDomain('listed.example')
    await repo.deleteDomain('open.example')
    await repo.updateSettings(settings)
  })

  test('imports the accounts of another server, and changes nothing it already has', async () => {
    const [dave, erin, frank, owner] = [signer(), signer(), signer(), signer()].map(({ pubkey }) => pubkey)
    const address = (localPart: string, pubkey: string, isPrivate = false) => ({
      localPart,
      pubkey,
      private: isPrivate,
      createdAt: '2026-06-28T10:00:00+00:00',
    })
    const accounts = {
      addresses: [
        address('dave', dave),
        address('dave.shop', dave, true),
        address('erin', erin),
        address('frank', frank),
        address('gone', dave),
        address('_smtp', dave),
        address(dave, dave),
      ],
      members: [dave, owner],
      disabledKeys: [erin],
    }
    const client = new pg.Client({ connectionString: url })
    await client.connect()
    try {
      const run = () => importAccounts(client, 'import.example', accounts, [owner])
      await expect(run()).rejects.toThrow('import.example is not connected')
      await repo.createDomain(newDomain('import.example'))
      const held = { domain: 'import.example', localPart: 'frank', pubkeys: [BOB], createdBy: BOB }
      await repo.putAddress(held)
      await repo.putAddress({ ...held, localPart: 'gone' })
      await repo.deleteAddress('import.example', 'gone')

      const left = { reserved: ['_smtp', dave], deleted: ['gone'], taken: ['frank'] }
      expect(await run()).toEqual({ addresses: 3, members: 1, blockedKeys: 1, ...left })
      await repo.putAddress({
        domain: 'import.example',
        localPart: 'dave',
        pubkeys: [dave],
        createdBy: dave,
        private: true,
      })
      expect(await run()).toEqual({ addresses: 0, members: 0, blockedKeys: 0, ...left })
    } finally {
      await client.end()
    }

    const imported = { createdBy: dave, private: true, enabled: true, createdAt: '2026-06-28T10:00:00.000Z' }
    expect(await repo.findAddress('import.example', 'dave')).toMatchObject(imported)
    expect(await repo.findAddress('import.example', 'dave.shop')).toMatchObject({ ...imported, pubkeys: [dave] })
    expect(await repo.findAddress('import.example', 'erin')).toMatchObject({ pubkeys: [erin], enabled: false })
    expect(await repo.findAddress('import.example', 'frank')).toMatchObject({ pubkeys: [BOB] })
    expect(await repo.findMember(dave)).toMatchObject({ invitedBy: owner })
    expect(await repo.findMember(owner)).toBeNull()
    expect(await repo.isBlockedKey(erin)).toBe(true)
    await repo.deleteDomain('import.example')
  })

  test('creates the server key once and keeps it', async () => {
    const first = generateKeyPair()

    expect(await repo.findOrCreateServerKey(first)).toEqual(first)
    expect(await repo.findOrCreateServerKey(generateKeyPair())).toEqual(first)
  })
})

describe.skipIf(!databaseUrl)('the migration to domains that belong to the server', () => {
  const schema = `test_${randomBytes(6).toString('hex')}`
  const url = databaseUrl && schemaUrl(schema)
  let dir: string
  let client: pg.Client

  beforeAll(async () => {
    client = new pg.Client({ connectionString: url })
    await client.connect()
    await client.query(`create schema ${schema}`)

    dir = await mkdtemp(join(tmpdir(), 'migrations-'))
    const migrations = new URL('../migrations/', import.meta.url)
    for (const file of await readdir(migrations)) {
      if (file < '033') await copyFile(new URL(file, migrations), join(dir, file))
    }
    await migrate(url, pathToFileURL(`${dir}/`))
  })

  afterAll(async () => {
    await client?.query(`drop schema ${schema} cascade`)
    await client?.end()
    await rm(dir, { recursive: true, force: true })
  })

  test('keeps the verified domains with their addresses, and refuses to put a suspended one back in service', async () => {
    const claim = (domain: string, pubkey: string, bridgePubkey: string, verified: boolean, catchAll: boolean) =>
      client.query(
        `insert into domains (domain, pubkey, verification_token, dkim_selector, dkim_public_key, dkim_private_key,
          bridge_pubkey, bridge_private_key, blossom_servers, checks, verified_at, catch_all)
        values ($1, $2, 't', 'nostrmail', 'public', 'private', $3, $3, '{}', $4, case when $5 then now() end, $6)`,
        [domain, pubkey, bridgePubkey, { ...SENDING, ownership: { status: 'ok', found: [] } }, verified, catchAll],
      )
    await claim('example.com', ALICE, '1'.repeat(64), true, true)
    await claim('example.com', BOB, '2'.repeat(64), false, false)
    await claim('pending.example', BOB, '3'.repeat(64), false, false)
    await claim('quiet.example', BOB, '4'.repeat(64), true, false)
    await client.query(
      `insert into addresses (domain, local_part, pubkeys, owner_pubkey, created_by)
      values ('example.com', 'carol', array[$1], $2, $1)`,
      [CAROL, ALICE],
    )
    await client.query(
      `insert into deleted_addresses (domain, local_part, owner_pubkey) values ('example.com', 'old', $1)`,
      [ALICE],
    )
    await client.query(
      `insert into abuse_reports (domain, email_id, mail_from, header_from, subject, message, admin_deleted_at)
      values ('example.com', 'one', '', '', 'kept', '', null), ('example.com', 'two', '', '', 'deleted', '', now())`,
    )
    await client.query(`insert into suspended_domains (domain) values ('quiet.example'), ('spam.example')`)

    await expect(migrate(url)).rejects.toThrow(/a verified domain is suspended/)
    await client.query(`delete from suspended_domains where domain = 'quiet.example'`)
    await migrate(url)

    const repo = new PgDomainRepository(url)
    try {
      const domains = await repo.listDomains()
      expect(domains.map(({ domain, catchAllPubkey, addressCount }) => [domain, catchAllPubkey, addressCount])).toEqual(
        [
          ['example.com', ALICE, 1],
          ['quiet.example', null, 0],
        ],
      )
      expect(domains[0].checks).toEqual(SENDING)
      expect(await repo.findAddress('example.com', 'carol')).toMatchObject({ pubkeys: [CAROL], createdBy: CAROL })
      expect(await repo.isDeletedAddress('example.com', 'old')).toBe(true)
      expect((await repo.listAbuseReports()).map((report) => report.subject)).toEqual(['kept'])
      expect(await repo.hasServedDomain('spam.example')).toBe(true)
      expect(await repo.hasServedDomain('pending.example')).toBe(false)
    } finally {
      await repo.close()
    }
  })
})
