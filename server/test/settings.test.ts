import { npubEncode } from 'nostr-tools/nip19'
import { expect, test } from 'vitest'
import { parseSettingsChanges } from '../src/settings.js'
import { apiConfig, MemoryDomainRepository, settingsStore, signer } from './helpers.js'

const RELAY = apiConfig.relayUrl
const BLOSSOM = apiConfig.blossomUrl

test('the server relay and Blossom server are announced when they change', async () => {
  const repo = new MemoryDomainRepository()
  const settings = settingsStore(repo, { domainRelay: null, domainBlossomServer: null })

  expect(await settings.announce(RELAY, BLOSSOM)).toBe(true)
  expect(await settings.announce(RELAY, BLOSSOM)).toBe(false)
  expect(await settings.announce(RELAY, 'https://other.example.org')).toBe(true)
  expect(await settings.announce('wss://other.example.org/', 'https://other.example.org')).toBe(true)

  expect(repo.storedSettings.domainRelay).toBe('wss://other.example.org/')
  expect(repo.storedSettings.domainBlossomServer).toBe('https://other.example.org')
})

test('changing a setting keeps the relay and Blossom server announced, and returns the settings without them', async () => {
  const repo = new MemoryDomainRepository()
  const settings = settingsStore(repo)

  const updated = await settings.update({ maxSentMessageBytes: 2 * 1024 * 1024 })

  expect(updated).toEqual({ ...settings.current, maxSentMessageBytes: 2 * 1024 * 1024 })
  expect(updated).not.toHaveProperty('domainRelay')
  expect(updated).not.toHaveProperty('domainBlossomServer')
  expect(repo.storedSettings.domainRelay).toBe(RELAY)
  expect(repo.storedSettings.domainBlossomServer).toBe(BLOSSOM)
})

test('parses the settings an admin changes, URLs and keys normalized and once each', () => {
  const [alice, bob] = [signer().pubkey, signer().pubkey]
  expect(
    parseSettingsChanges({
      maxReceivedMessageBytes: 50 * 1024 * 1024,
      maxSentMessageBytes: 10 * 1024 * 1024,
      maxBlobStorageBytes: 50 * 1024 * 1024 * 1024,
      blossomServers: ['https://Blossom.Example.com/', 'https://blossom.example.com'],
      indexerRelays: [' wss://indexer.example.com/ '],
      dnsblZones: ['Zen.Spamhaus.org.', 'zen.spamhaus.org', 'bl.spamcop.net'],
      requestWatchers: [` ${npubEncode(alice)} `, alice.toUpperCase(), bob],
      allowlistUrl: ' https://Lists.example.com/keys.txt?raw=1 ',
      quotas: { addressesPerHour: 0, recipientsPerDay: null },
    }),
  ).toEqual({
    changes: {
      maxReceivedMessageBytes: 50 * 1024 * 1024,
      maxSentMessageBytes: 10 * 1024 * 1024,
      maxBlobStorageBytes: 50 * 1024 * 1024 * 1024,
      blossomServers: ['https://blossom.example.com'],
      indexerRelays: ['wss://indexer.example.com/'],
      dnsblZones: ['zen.spamhaus.org', 'bl.spamcop.net'],
      requestWatchers: [alice, bob],
      allowlistUrl: 'https://lists.example.com/keys.txt?raw=1',
      quotas: { addressesPerHour: 0, recipientsPerDay: null },
    },
  })
  expect(parseSettingsChanges({ dnsblZones: [], requestWatchers: [], allowlistUrl: null })).toEqual({
    changes: { dnsblZones: [], requestWatchers: [], allowlistUrl: null },
  })
  expect(parseSettingsChanges({})).toEqual({ changes: {} })
  expect(parseSettingsChanges({ domainRelay: 'wss://relay.example.com/' })).toEqual({ changes: {} })
})

test.each([
  [null, 'invalid_settings'],
  [[], 'invalid_settings'],
  [{ maxReceivedMessageBytes: 1024 }, 'invalid_max_received_message_bytes'],
  [{ maxReceivedMessageBytes: 2 * 1024 * 1024 * 1024 }, 'invalid_max_received_message_bytes'],
  [{ maxSentMessageBytes: 1024 }, 'invalid_max_sent_message_bytes'],
  [{ maxSentMessageBytes: 1.5 * 1024 * 1024 + 0.5 }, 'invalid_max_sent_message_bytes'],
  [{ maxSentMessageBytes: 2 * 1024 * 1024 * 1024 }, 'invalid_max_sent_message_bytes'],
  [{ maxBlobStorageBytes: 1024 }, 'invalid_max_blob_storage_bytes'],
  [{ maxBlobStorageBytes: 2 * 1024 ** 4 }, 'invalid_max_blob_storage_bytes'],
  [{ blossomServers: ['http://blossom.example.com'] }, 'invalid_blossom_servers'],
  [{ indexerRelays: ['wss://localhost'] }, 'invalid_indexer_relays'],
  [{ dnsblZones: 'zen.spamhaus.org' }, 'invalid_dnsbl_zones'],
  [{ dnsblZones: ['localhost'] }, 'invalid_dnsbl_zones'],
  [{ dnsblZones: ['https://zen.spamhaus.org'] }, 'invalid_dnsbl_zones'],
  [
    { dnsblZones: ['a.example', 'b.example', 'c.example', 'd.example', 'e.example', 'f.example'] },
    'invalid_dnsbl_zones',
  ],
  [{ requestWatchers: 'a'.repeat(64) }, 'invalid_request_watchers'],
  [{ requestWatchers: ['a'.repeat(64), 'alice'] }, 'invalid_request_watchers'],
  [{ requestWatchers: Array.from({ length: 11 }, (_, i) => i.toString(16).repeat(64)) }, 'invalid_request_watchers'],
  [{ allowlistUrl: 'http://lists.example.com/keys.txt' }, 'invalid_allowlist_url'],
  [{ allowlistUrl: 'https://localhost/keys.txt' }, 'invalid_allowlist_url'],
  [{ allowlistUrl: '' }, 'invalid_allowlist_url'],
  [{ allowlistUrl: ['https://lists.example.com/keys.txt'] }, 'invalid_allowlist_url'],
  [{ quotas: null }, 'invalid_quotas'],
  [{ quotas: { addressesPerHour: -1 } }, 'invalid_quotas'],
  [{ quotas: { addressesPerHour: 1.5 } }, 'invalid_quotas'],
  [{ quotas: { addressesPerHour: '5' } }, 'invalid_quotas'],
  [{ quotas: { addresses: 5 } }, 'invalid_quotas'],
])('refuses %j with %s', (body, error) => {
  expect(parseSettingsChanges(body)).toEqual({ error })
})
