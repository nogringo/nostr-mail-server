import { getToken } from 'nostr-tools/nip98'
import type { Signer } from './signer'

export type RecordId = 'mx' | 'nip05' | 'spf' | 'dkim' | 'dmarc'

// Who serves https://<domain>/.well-known/nostr.json: this server, which the
// domain's A record points to, or the domain's own website.
export type Nip05Host = 'server' | 'owner'

export type SharedWith = 'allowlist' | 'everyone'

export type Creating = 'users' | 'admins'

export type Sending = 'members' | 'admins'

export type CheckStatus = 'ok' | 'missing' | 'mismatch' | 'error'

export interface RecordCheck {
  status: CheckStatus
  found: string[]
}

// A DNS record to publish, or the NIP-05 entry the domain's website lists.
export interface DnsRecord {
  id: RecordId
  type: 'MX' | 'TXT' | 'A' | 'NIP-05'
  name: string
  value: string
  priority?: number
  required: boolean
  check: RecordCheck | null
}

// A record the server itself needs, checked when the admin overview loads.
export interface ServerRecord {
  id: 'host' | 'ptr' | 'spf' | 'nostr'
  type: 'A' | 'PTR' | 'TXT'
  name: string
  value: string
  check: RecordCheck
}

export interface Domain {
  domain: string
  // The domain's own key, served as _smtp@<domain>.
  bridgePubkey: string
  checkedAt: string | null
  blossomServers: string[]
  nip05: Nip05Host
  // The keys that have an npub address on it. Null for none.
  shared: SharedWith | null
  // Who creates addresses there: the keys it is shared with, or the admins alone.
  creating: Creating
  // Who sends from the addresses it creates there: the members and the keys of the allowlist, or the admins alone.
  sending: Sending
  // Mail to an address it does not know creates that address for this key. Null while the catch-all is off.
  catchAllPubkey: string | null
  createdAt: string
  records: DnsRecord[]
}

export type AdminDomain = Domain & { addressCount: number }

// Mail sent to abuse@ of a domain, kept on the server.
export interface AbuseReport {
  id: number
  domain: string
  mailFrom: string
  // The From and Subject fields, decoded.
  from: string
  subject: string
  size: number
  receivedAt: string
}

// What any key sees of the server.
export interface Account {
  admin: boolean
  // It sends no mail and creates no address.
  blocked: boolean
  // It sends from the addresses it creates: an admin, a member, or a key of the server's allowlist.
  sends: boolean
  // Null for a key that is no member, and for an admin, who needs not be one.
  membership: Membership | null
  // What it asked the admins, until it is a member.
  request: JoinRequest | null
  // Where the key has its npub address.
  sharedDomains: string[]
  // Among them, those where only the admins create others.
  npubOnlyDomains: string[]
  // Among its domains, those where only the admins send, or nobody until SPF and DKIM are found.
  receiveOnlyDomains: string[]
  // Those that deliver to this key and that it manages.
  addresses: Address[]
  // Those an admin gave this key, which only the admins manage.
  givenAddresses: string[]
  quotas: Quotas
}

// A member sends mail from the addresses it creates, and invites others.
export interface Membership {
  joinedAt: string
  // When it may start inviting.
  invitesFrom: string
  invited: Pick<Member, 'pubkey' | 'joinedAt'>[]
}

export interface JoinRequest {
  requestedAt: string
  refused: boolean
  // False for a key that only tried to send an email, which may still write, once, refused or not.
  written: boolean
}

// A key that asks the admins to make it a member.
export interface MembershipRequest {
  pubkey: string
  // Null for a key that only tried to send an email, from `triedFrom`.
  message: string | null
  triedFrom: string | null
  requestedAt: string
  // When it created the oldest address it still has.
  addressSince: string | null
  // How many admins and members follow it, or null when none of their follow lists was found.
  followers: number | null
}

// The most followed requests, out of `total`.
export interface RequestList {
  requests: MembershipRequest[]
  total: number
}

export interface Member {
  pubkey: string
  // The admin or the member who brought it in.
  invitedBy: string
  joinedAt: string
}

// With how many members it brought in, directly or not.
export type AdminMember = Member & { broughtIn: number }

export const QUOTA_NAMES = [
  'minNameLength',
  'addressesPerHour',
  'recipientsPerDay',
  'addressesPerIpPerHour',
  'recipientsPerIpPerHour',
  'invitations',
  'daysBeforeInviting',
  'requestsPerIpPerHour',
] as const

export type QuotaName = (typeof QUOTA_NAMES)[number]

// What the keys of the users may do, null for no limit. The admins have none.
export type Quotas = Record<QuotaName, number | null>

export interface Address {
  domain: string
  localPart: string
  address: string
  // Each one gets the mail and sends from the address. NIP-05 shows none of them when there are several.
  pubkeys: string[]
  // Who manages it besides the admins.
  createdBy: string
  // NIP-05 does not show which key it reaches.
  private: boolean
  // Mail to it is taken and dropped, without the sender knowing. It still sends.
  enabled: boolean
  // Mail delivered to its keys, mail it dropped, and mail sent from it.
  receivedCount: number
  blockedCount: number
  sentCount: number
  // Mail from these addresses, or from these domains and their subdomains, is dropped.
  blockedSenders: string[]
  createdAt: string
}

// Left out, an address is public and enabled.
export type AddressSettings = Partial<Pick<Address, 'private' | 'enabled'>>

// Only an admin names the pubkeys. Left out, an address keeps its own, and a new one delivers to the signing key.
export type AddressInput = AddressSettings & Partial<Pick<Address, 'pubkeys'>>

// Nothing creates it again until an admin allows it.
export interface DeletedAddress {
  domain: string
  localPart: string
  address: string
  deletedAt: string
}

export interface AddressList {
  addresses: Address[]
  deletedAddresses: DeletedAddress[]
}

// It sends no mail and creates no address. It still receives.
export interface BlockedKey {
  pubkey: string
  blockedAt: string
}

export interface ServerSettings {
  maxReceivedMessageBytes: number
  // Also the largest blob the server's Blossom server takes.
  maxSentMessageBytes: number
  // Uploads to the server's Blossom server stop once its blobs reach this size together.
  maxBlobStorageBytes: number
  // Given to new domains for their large mail.
  blossomServers: string[]
  // Where the lists of other keys are looked up.
  indexerRelays: string[]
  // Mail from an address these DNS blocklists list is refused.
  dnsblZones: string[]
  // Told about each membership request besides the admins, in hex. The server takes npubs too.
  requestWatchers: string[]
  // A text file of keys that send without being members, or null for none.
  allowlistUrl: string | null
  quotas: Quotas
}

// The quotas left out keep their value too.
export type SettingsChanges = Partial<Omit<ServerSettings, 'quotas'>> & { quotas?: Partial<Quotas> }

export interface AdminOverview {
  domains: AdminDomain[]
  // Oldest first.
  members: AdminMember[]
  blockedKeys: BlockedKey[]
  settings: ServerSettings
  abuseReports: AbuseReport[]
  serverRecords: ServerRecord[]
}

export class ApiError extends Error {
  constructor(
    readonly code: string,
    readonly status: number,
  ) {
    super(code)
  }
}

export type Api = ReturnType<typeof createApi>

type Fetch = (url: string, init: RequestInit) => Promise<Response>

// The API is served on the same origin as the site, so the URL signed for
// NIP-98 is the one the server sees.
export function createApi(
  signer: Signer,
  origin = window.location.origin,
  fetchImpl: Fetch = (url, init) => fetch(url, init),
) {
  async function send(method: string, path: string, payload?: Record<string, unknown>): Promise<Response> {
    const url = origin + path
    // With a payload, NIP-98 signs the hash of the exact JSON sent.
    const authorization = await getToken(url, method, (event) => signer.signEvent(event), true, payload)
    const response = await fetchImpl(
      url,
      payload
        ? {
            method,
            headers: { authorization, 'content-type': 'application/json' },
            body: JSON.stringify(payload),
          }
        : { method, headers: { authorization } },
    )
    if (!response.ok) {
      const body = await response.json().catch(() => null)
      throw new ApiError(body?.error ?? 'http_error', response.status)
    }

    return response
  }

  async function call(method: string, path: string, payload?: Record<string, unknown>) {
    const response = await send(method, path, payload)
    return response.status === 204 ? null : response.json()
  }

  const domainPath = (name: string) => `/domains/${encodeURIComponent(name)}`
  const addressPath = (name: string, localPart: string) =>
    `${domainPath(name)}/addresses/${encodeURIComponent(localPart)}`
  const senderPath = (name: string, localPart: string, sender: string) =>
    `${addressPath(name, localPart)}/blocked-senders/${encodeURIComponent(sender)}`

  return {
    account: (): Promise<Account> => call('GET', '/account'),
    getDomain: async (name: string): Promise<Domain> => (await call('GET', domainPath(name))).domain,
    connectDomain: async (name: string): Promise<Domain> => (await call('PUT', domainPath(name))).domain,
    checkDomain: async (name: string): Promise<Domain> => (await call('POST', `${domainPath(name)}/check`)).domain,
    // Checks the domain again, since the NIP-05 check depends on who serves it.
    setNip05Host: async (name: string, nip05: Nip05Host): Promise<Domain> =>
      (await call('PUT', `${domainPath(name)}/nip05`, { nip05 })).domain,
    setShared: async (name: string, shared: SharedWith | null): Promise<Domain> =>
      (await call('PUT', `${domainPath(name)}/shared`, { shared })).domain,
    setCreating: async (name: string, creating: Creating): Promise<Domain> =>
      (await call('PUT', `${domainPath(name)}/creating`, { creating })).domain,
    setSending: async (name: string, sending: Sending): Promise<Domain> =>
      (await call('PUT', `${domainPath(name)}/sending`, { sending })).domain,
    // An npub or hex key, or null to turn it off.
    setCatchAll: async (name: string, pubkey: string | null): Promise<Domain> =>
      (await call('PUT', `${domainPath(name)}/catch-all`, { pubkey })).domain,
    removeDomain: async (name: string): Promise<void> => {
      await call('DELETE', domainPath(name))
    },
    domainKey: async (name: string): Promise<string> => (await call('GET', `${domainPath(name)}/key`)).nsec,
    replaceDomainKey: async (name: string, nsec: string): Promise<Domain> =>
      (await call('PUT', `${domainPath(name)}/key`, { nsec })).domain,
    listAddresses: (name: string): Promise<AddressList> => call('GET', `${domainPath(name)}/addresses`),
    putAddress: async (name: string, localPart: string, input: AddressInput): Promise<Address> =>
      (await call('PUT', addressPath(name, localPart), { ...input })).address,
    // The server picks a name nobody holds.
    addRandomAddress: async (name: string, input: AddressInput): Promise<Address> =>
      (await call('POST', `${domainPath(name)}/addresses`, { ...input })).address,
    removeAddress: async (name: string, localPart: string): Promise<void> => {
      await call('DELETE', addressPath(name, localPart))
    },
    // A sender is an address, or a domain with its subdomains.
    blockSender: async (name: string, localPart: string, sender: string): Promise<Address> =>
      (await call('PUT', senderPath(name, localPart, sender))).address,
    unblockSender: async (name: string, localPart: string, sender: string): Promise<void> => {
      await call('DELETE', senderPath(name, localPart, sender))
    },
    // Without a local part, every deleted address of the domain.
    allowDeletedAddresses: async (name: string, localPart?: string): Promise<void> => {
      const path = `${domainPath(name)}/deleted-addresses`
      await call('DELETE', localPart === undefined ? path : `${path}/${encodeURIComponent(localPart)}`)
    },
    // An npub or hex key.
    addMember: async (key: string): Promise<Member> =>
      (await call('PUT', `/members/${encodeURIComponent(key)}`)).member,
    requestMembership: async (message: string): Promise<JoinRequest> =>
      (await call('POST', '/members/requests', { message })).request,
    // Adding the member accepts its request.
    listRequests: (): Promise<RequestList> => call('GET', '/admin/requests'),
    refuseRequest: async (pubkey: string): Promise<void> => {
      await call('DELETE', `/admin/requests/${pubkey}`)
    },
    adminOverview: (): Promise<AdminOverview> => call('GET', '/admin/domains'),
    abuseMessage: async (id: number): Promise<Blob> => (await send('GET', `/admin/abuse-reports/${id}`)).blob(),
    deleteAbuseReport: async (id: number): Promise<void> => {
      await call('DELETE', `/admin/abuse-reports/${id}`)
    },
    blockKey: async (key: string): Promise<BlockedKey> =>
      (await call('PUT', `/admin/blocked-keys/${encodeURIComponent(key)}`)).blockedKey,
    // Blocks the key and everyone it brought in.
    blockBranch: async (pubkey: string): Promise<BlockedKey[]> =>
      (await call('PUT', `/admin/blocked-keys/${pubkey}/branch`)).blockedKeys,
    unblockKey: async (pubkey: string): Promise<void> => {
      await call('DELETE', `/admin/blocked-keys/${pubkey}`)
    },
    // The settings left out keep their value.
    updateSettings: async (changes: SettingsChanges): Promise<ServerSettings> =>
      (await call('PATCH', '/admin/settings', changes)).settings,
  }
}
