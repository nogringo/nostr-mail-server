import { expect, test } from 'vitest'
import { MESSAGES } from '../src/i18n'
import type { Domain, RecordId } from '../src/lib/api'
import { domainStatus } from '../src/lib/domain'

const status = (domain: Domain) => domainStatus(domain, MESSAGES.en.domainStatus)

const IDS: RecordId[] = ['mx', 'nip05', 'spf', 'dkim', 'dmarc']

function domainWith(found: RecordId[], fields: Partial<Domain> = {}): Domain {
  return {
    domain: 'example.com',
    bridgePubkey: 'ab'.repeat(32),
    checkedAt: '2026-10-20T10:00:00Z',
    blossomServers: [],
    nip05: 'server',
    shared: null,
    creating: 'users',
    sending: 'members',
    catchAllPubkey: null,
    createdAt: '2026-10-20T09:00:00Z',
    records: IDS.map((id) => ({
      id,
      type: 'TXT',
      name: '',
      value: '',
      required: id !== 'dmarc',
      check: { status: found.includes(id) ? 'ok' : 'missing', found: [] },
    })),
    ...fields,
  }
}

test('names what a domain waits for next', () => {
  expect(status(domainWith([], { checkedAt: null })).text).toBe('Publish the DNS records, then check them')
  expect(status(domainWith([])).text).toBe('Waiting for the MX record')
  expect(status(domainWith(['mx'])).text).toBe('Receiving mail, waiting for the A record')
  expect(status(domainWith(['mx'], { nip05: 'owner' })).text).toBe('Receiving mail, waiting for _smtp in your NIP-05')
  expect(status(domainWith(['mx', 'nip05'])).text).toBe('Receiving mail, waiting for SPF and DKIM to send')
  expect(status(domainWith(['mx', 'nip05', 'spf', 'dkim']))).toEqual({
    tone: 'ok',
    text: 'Sending and receiving mail',
  })
})

test('names the domain status in French', () => {
  expect(domainStatus(domainWith(['mx']), MESSAGES.fr.domainStatus).text).toBe(
    "Reçoit les e-mails, en attente de l'enregistrement A",
  )
})
