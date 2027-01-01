import type { DNSResolver } from 'mailauth'
import type { NostrEvent } from 'nostr-tools/pure'

export interface AppConfig {
  port: number
  smtpPort: number
  databaseUrl: string
  mxHost: string
  spfInclude: string
  publicIpv4: string
  dkimSelector: string
  dnsServers: string[]
  tls: TlsFiles | null
  // Hex pubkeys that connect and manage the domains of the server.
  adminPubkeys: string[]
  // The Rspamd worker that checks the mail received, or null to check none.
  rspamdUrl: string | null
  // The service that pushes the mail received to the recipients' phones, or null to push nothing.
  inboundNotifications: InboundNotifications | null
  // Where the server's own relay and Blossom server answer, the only ones the domain keys announce.
  nostrHost: string
  relayUrl: string
  blossomUrl: string
}

// PEM files of the certificate SMTP offers with STARTTLS.
export interface TlsFiles {
  certFile: string
  keyFile: string
}

// nmail-api's POST /inbound/notifications, and the bearer token it takes.
export interface InboundNotifications {
  url: string
  token: string
}

export type DomainConfig = Pick<AppConfig, 'mxHost' | 'spfInclude' | 'publicIpv4' | 'dkimSelector'>

export type ApiConfig = DomainConfig & Pick<AppConfig, 'adminPubkeys' | 'nostrHost' | 'relayUrl' | 'blossomUrl'>

export type RecordId = 'mx' | 'nip05' | 'spf' | 'dkim' | 'dmarc'

export type CheckStatus = 'ok' | 'missing' | 'mismatch' | 'error'

export interface RecordCheck {
  status: CheckStatus
  found: string[]
}

export type DomainChecks = Record<RecordId, RecordCheck>

// A DNS record to publish, or the NIP-05 entry the domain's own website lists.
export interface DnsRecord {
  id: RecordId
  type: 'MX' | 'TXT' | 'A' | 'NIP-05'
  name: string
  value: string
  priority?: number
  required: boolean
}

// What the server itself needs in DNS, and what a check of it found.
export interface ServerRecord {
  id: 'host' | 'ptr' | 'spf' | 'nostr'
  type: 'A' | 'PTR' | 'TXT'
  name: string
  value: string
  check: RecordCheck
}

export interface Domain {
  domain: string
  dkimSelector: string
  dkimPublicKey: string
  dkimPrivateKey: string
  // The domain's own key, served as _smtp@<domain>.
  bridgePubkey: string
  bridgePrivateKey: string
  // Where the domain's large mail is stored, published as the kind 10063 of its key.
  blossomServers: string[]
  nip05: Nip05Host
  // The keys that have an npub address on it. Null for none.
  shared: SharedWith | null
  creating: Creating
  sending: Sending
  // Mail to an address it does not know creates that address for this key, or is refused when null.
  catchAllPubkey: string | null
  checks: DomainChecks | null
  checkedAt: string | null
  createdAt: string
}

// Who serves https://<domain>/.well-known/nostr.json: this server, which the
// domain's A record points to, or the domain's own website.
export type Nip05Host = 'server' | 'owner'

export type SharedWith = 'allowlist' | 'everyone'

// Who creates addresses on a domain for itself: the keys it is shared with, or the admins alone.
export type Creating = 'users' | 'admins'

// Who sends from the addresses it creates on a domain, and from its npub address there: the members and the keys of the
// allowlist, or the admins alone.
export type Sending = 'members' | 'admins'

export type DomainSummary = Domain & {
  addressCount: number
}

// A key that sends no mail and creates no address. It still receives.
export interface BlockedKey {
  pubkey: string
  blockedAt: string
}

// A key that sends mail from the addresses it creates, and invites others. The admins do both without being listed.
export interface Member {
  pubkey: string
  // The admin or the member who brought it in.
  invitedBy: string
  joinedAt: string
}

// A key that asks the admins to make it a member.
export interface MembershipRequest {
  pubkey: string
  // Null for a key that only tried to send an email.
  message: string | null
  // The address it tried to send from, when that made the request.
  triedFrom: string | null
  requestedAt: string
  // When it created the oldest address it still has, or null once it has none.
  addressSince: string | null
}

export type RequestState = Pick<MembershipRequest, 'triedFrom' | 'requestedAt'> & {
  refused: boolean
  // Whether the key wrote a message, which it does once.
  written: boolean
}

// What the admins change from the /admin page.
export interface ServerSettings {
  // Largest message received over SMTP.
  maxReceivedMessageBytes: number
  // Largest message a client hands over to send, as the blob it uploads.
  maxSentMessageBytes: number
  // Largest size of the blobs the server holds together, past which uploads are refused.
  maxBlobStorageBytes: number
  // Given to new domains for their large mail, and used by the server key.
  blossomServers: string[]
  // Where the lists of other keys are looked up, and those of the domain keys published.
  indexerRelays: string[]
  // RFC 5782 blocklists: mail from an address they list is refused, complaints to abuse@ excepted.
  dnsblZones: string[]
  // Told about each membership request besides the admins.
  requestWatchers: string[]
  // Where the list of keys that send without being members is read, or null for none.
  allowlistUrl: string | null
  quotas: Quotas
}

// What the keys of the users may do, null for no limit. The admins have none.
export interface Quotas {
  // Fewest characters in the name of an address a key creates. Random names and the catch-all are not held to it.
  minNameLength: number | null
  // Addresses a key creates in an hour, or the catch-all of a domain does, deleted since or not.
  addressesPerHour: number | null
  // Recipients a key sends mail to in a day, from every domain together.
  recipientsPerDay: number | null
  // Addresses created in an hour from one IP address, by every key together, deleted since or not.
  addressesPerIpPerHour: number | null
  // Recipients of the mail sent in an hour from one IP address, by every key together.
  recipientsPerIpPerHour: number | null
  // Keys a member invites, blocked since or not.
  invitations: number | null
  // Days a member waits before its first invitation.
  daysBeforeInviting: number | null
  // Membership requests sent in an hour from one IP address, by every key together.
  requestsPerIpPerHour: number | null
}

export type QuotaName = keyof Quotas

// The quotas that count what was done over a period.
export type PeriodQuota = 'addressesPerHour' | 'recipientsPerDay'

// The relay (kinds 10002 and 10050) and the Blossom server (kinds 10063 and 11708) the domain keys announce, the
// server's own: kept to see them change.
export type StoredSettings = ServerSettings & {
  domainRelay: string | null
  domainBlossomServer: string | null
}

export type NewDomain = Pick<
  Domain,
  | 'domain'
  | 'dkimSelector'
  | 'dkimPublicKey'
  | 'dkimPrivateKey'
  | 'bridgePubkey'
  | 'bridgePrivateKey'
  | 'blossomServers'
>

export interface Address {
  domain: string
  localPart: string
  // Each one gets the mail and sends from the address. NIP-05 serves the key of an address with only one.
  pubkeys: string[]
  // Who manages it besides the admins.
  createdBy: string
  // NIP-05 does not serve it: mail still reaches the pubkeys, which nobody can look up.
  private: boolean
  // Mail to it is taken and dropped, so the sender cannot tell. It still sends.
  enabled: boolean
  // Mail delivered to its keys, mail it dropped, and mail sent from it. Counts only: no message is kept.
  receivedCount: number
  blockedCount: number
  sentCount: number
  // Mail from these addresses, or from these domains and their subdomains, is taken and dropped.
  blockedSenders: string[]
  createdAt: string
}

export type MailCount = 'received' | 'blocked' | 'sent'

// Public and enabled unless said otherwise.
export type NewAddress = Pick<Address, 'domain' | 'localPart' | 'pubkeys' | 'createdBy'> &
  Partial<Pick<Address, 'private' | 'enabled'>>

// Nothing creates it again until an admin allows it.
export interface DeletedAddress {
  domain: string
  localPart: string
  deletedAt: string
}

// A gift wrap addressed to a domain key, with its recipients and the blob its email is in.
export interface NewOutboundMessage {
  wrapId: string
  bridgePubkey: string
  wrap: NostrEvent
  senderPubkey: string
  recipients: string[]
  blobSha256?: string
}

// A blob a client uploaded to the server's Blossom endpoint.
export interface StoredBlob {
  sha256: string
  data: Buffer
  uploadedAt: string
}

export interface OutboundMessage {
  wrapId: string
  bridgePubkey: string
  wrap: NostrEvent
  // Null for an email queued before the sender was kept.
  senderPubkey: string | null
  receivedAt: string
  // The recipients due for an attempt.
  recipients: { address: string; attempts: number }[]
}

// Mail sent to abuse@ of a domain, as listed: the message is read on its own.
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

export type NewAbuseReport = Pick<AbuseReport, 'domain' | 'mailFrom' | 'from' | 'subject'> & {
  emailId: string
  message: Buffer
}

export interface KeyPair {
  pubkey: string
  privateKey: string
}

export type RecipientOutcome =
  | { status: 'delivered' | 'failed'; response: string }
  | { status: 'pending'; response: string; nextAttemptAt: Date }

export interface DomainRepository {
  findDomain(domain: string): Promise<Domain | null>
  findDomainByBridgePubkey(bridgePubkey: string): Promise<Domain | null>
  // Whether the domain was ever connected, removed since or not.
  hasServedDomain(domain: string): Promise<boolean>
  listDomains(): Promise<DomainSummary[]>
  // Returns the existing domain when it is already connected.
  createDomain(input: NewDomain): Promise<Domain>
  recordChecks(domain: string, checks: DomainChecks): Promise<Domain | null>
  setNip05Host(domain: string, nip05: Nip05Host): Promise<Domain | null>
  setShared(domain: string, shared: SharedWith | null): Promise<Domain | null>
  setCreating(domain: string, creating: Creating): Promise<Domain | null>
  setSending(domain: string, sending: Sending): Promise<Domain | null>
  setCatchAll(domain: string, pubkey: string | null): Promise<Domain | null>
  // Those shared with this key.
  listSharedDomains(pubkey: string): Promise<string[]>
  // Those where only the admins create addresses, shared or not.
  listNpubOnlyDomains(): Promise<string[]>
  // Those where only the admins send, without those whose catch-all is this key, and those without SPF and DKIM, where
  // nobody does.
  listReceiveOnlyDomains(pubkey: string): Promise<string[]>
  // Also drops its addresses and the mail it has to send.
  deleteDomain(domain: string): Promise<boolean>
  // Also drops the outbound mail wrapped to the old key, since nothing opens it any more.
  replaceBridgeKey(domain: string, bridgeKey: KeyPair): Promise<Domain | null>
  listBlockedKeys(): Promise<BlockedKey[]>
  isBlockedKey(pubkey: string): Promise<boolean>
  // Returns the existing entry when the key is already blocked.
  blockKey(pubkey: string): Promise<BlockedKey>
  unblockKey(pubkey: string): Promise<boolean>
  // Oldest first. With `invitedBy`, only those this key brought in.
  listMembers(invitedBy?: string): Promise<Member[]>
  findMember(pubkey: string): Promise<Member | null>
  // Adds the member unless the key that invites it already brought in `limit` others. Its request goes away.
  addMember(
    pubkey: string,
    invitedBy: string,
    limit: number | null,
  ): Promise<Member | 'already_member' | 'invitation_limit'>
  // Those that wait for an answer, but for the blocked keys.
  listRequests(): Promise<MembershipRequest[]>
  findRequest(pubkey: string): Promise<RequestState | null>
  // Returns false when the key already wrote to the admins. An attempt to send becomes this request, refused or not.
  addRequest(pubkey: string, message: string): Promise<boolean>
  // Asks for a key that tried to send from this address. Returns false when it has a request already, refused or not.
  addAttempt(pubkey: string, triedFrom: string): Promise<boolean>
  // Drops the message, and keeps the key from writing another. Returns whether its request was waiting.
  refuseRequest(pubkey: string): Promise<boolean>
  // Whether the allowlist names the key. An admin who refused its request, even one it made again since, has the last
  // word: the list is no use to it then.
  isListedKey(pubkey: string): Promise<boolean>
  // Takes these keys as those of the allowlist, unless the admins chose another one meanwhile.
  replaceListedKeys(allowlistUrl: string, pubkeys: string[]): Promise<void>
  addQuotaUsage(quota: PeriodQuota, subject: string, amount: number): Promise<void>
  // What the subject used of the quota since then.
  countQuotaUsage(quota: PeriodQuota, subject: string, since: Date): Promise<number>
  pruneQuotaUsage(before: Date): Promise<number>
  findSettings(): Promise<StoredSettings>
  // Another allowlist drops the keys of the one before.
  updateSettings(settings: StoredSettings): Promise<void>
  listAddresses(domain: string): Promise<Address[]>
  findAddress(domain: string, localPart: string): Promise<Address | null>
  // The addresses that deliver to a key, on every domain.
  listKeyAddresses(pubkey: string): Promise<Address[]>
  // Whether NIP-05 shows the key for an address of the domain.
  hasPublicAddress(domain: string, pubkey: string): Promise<boolean>
  // Creates the address, or gives an existing one the new pubkeys, privacy and state. An address given other
  // pubkeys is managed by `createdBy` from then on, one that keeps its pubkeys by the same key.
  putAddress(input: NewAddress): Promise<Address>
  // Creates the address, or changes the privacy and state of one the same key created. Returns null when it is
  // another key's.
  putCreatedAddress(input: NewAddress): Promise<Address | null>
  // Creates the address for this key, private. Returns false when it exists or was deleted.
  claimAddress(domain: string, localPart: string, pubkey: string): Promise<boolean>
  // With `createdBy`, only an address that key created. The address is kept among the deleted ones.
  deleteAddress(domain: string, localPart: string, createdBy?: string): Promise<boolean>
  listDeletedAddresses(domain: string): Promise<DeletedAddress[]>
  isDeletedAddress(domain: string, localPart: string): Promise<boolean>
  // Lets the address be created again, or all of them without `localPart`. Returns how many it let go.
  allowDeletedAddresses(domain: string, localPart?: string): Promise<number>
  // Does nothing for an address that is not stored.
  countMail(domain: string, localPart: string, count: MailCount): Promise<void>
  // Does nothing when the address already blocks the sender.
  blockSender(domain: string, localPart: string, sender: string): Promise<void>
  unblockSender(domain: string, localPart: string, sender: string): Promise<boolean>
  hasOutboundMessage(wrapId: string): Promise<boolean>
  // Does nothing when the wrap is already known.
  addOutboundMessage(input: NewOutboundMessage): Promise<void>
  // Leaves out these wraps, and the emails of these senders.
  listDueOutboundMessages(limit: number, except?: { wrapIds: string[]; senders: string[] }): Promise<OutboundMessage[]>
  // The wrap and its sender are dropped once no recipient is pending.
  recordOutcomes(wrapId: string, outcomes: Map<string, RecipientOutcome>): Promise<void>
  // Deletes the messages received before `before` that wait for nothing.
  pruneOutboundMessages(before: Date): Promise<number>
  // Stores the blob unless it is there, and pins it for these keys. A pin already there keeps its date.
  addBlob(sha256: string, data: Buffer, pinFor: string[]): Promise<void>
  // Pins a stored blob for more keys, the same way.
  pinBlob(sha256: string, pinFor: string[]): Promise<void>
  // When the key pinned the blob, or null when it does not pin it.
  findPin(sha256: string, pubkey: string): Promise<string | null>
  // Removes the key's pin. The blob goes with its last pin, unless an email waits for it. Returns whether
  // the key pinned it.
  unpinBlob(sha256: string, pubkey: string): Promise<boolean>
  // The size of every blob stored.
  countBlobBytes(): Promise<number>
  findBlob(sha256: string): Promise<StoredBlob | null>
  // Makes the recipients of the emails in the blob due now. Returns how many.
  wakeBlobRecipients(sha256: string): Promise<number>
  // Deletes the blobs no email waits for: those of emails no longer pending, and those no email took that were
  // uploaded before `before`.
  pruneBlobs(before: Date): Promise<number>
  // Does nothing when the domain already has this message.
  addAbuseReport(input: NewAbuseReport): Promise<void>
  // Newest first.
  listAbuseReports(): Promise<AbuseReport[]>
  findAbuseMessage(id: number): Promise<Buffer | null>
  deleteAbuseReport(id: number): Promise<boolean>
  // Stores `generated` as the server's key unless it already has one, and returns the stored key.
  findOrCreateServerKey(generated: KeyPair): Promise<KeyPair>
}

// What https://<domain>/.well-known/nostr.json lists for a name. NIP-05 clients
// ignore redirects, so a redirect is reported rather than followed.
export type Nip05Lookup = (domain: string, name: string) => Promise<{ pubkey: string | null } | { redirect: string }>

export interface MxRecord {
  exchange: string
  priority: number
}

export interface DnsLookup {
  // Each TXT record has its character strings joined. A missing name or type yields [].
  txt(name: string): Promise<string[]>
  mx(name: string): Promise<MxRecord[]>
  // The A and AAAA records.
  addresses(name: string): Promise<string[]>
  // The host names of the PTR records of an IP address.
  reverse(address: string): Promise<string[]>
  // The raw answers mailauth evaluates SPF with.
  resolve: DNSResolver
}
