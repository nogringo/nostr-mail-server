import { isIPv4, isIPv6, type Socket } from 'node:net'
import { fileURLToPath } from 'node:url'
import type { DNSResolver } from 'mailauth'
import { decrypt, getConversationKey } from 'nostr-tools/nip44'
import { wrapEvent } from 'nostr-tools/nip59'
import { finalizeEvent, generateSecretKey, getPublicKey, type NostrEvent } from 'nostr-tools/pure'
import type { buildApp } from '../src/app.js'
import type { BlobStore, EncryptedBlob } from '../src/blossom.js'
import { generateDkimKeyPair } from '../src/dkim.js'
import { NIP98_KIND, sha256Hex } from '../src/nip98.js'
import { generateKeyPair } from '../src/nostr.js'
import { NO_QUOTAS } from '../src/quotas.js'
import { sendsMail } from '../src/records.js'
import type { Inbox, PublishResult, RelayNetwork } from '../src/relays.js'
import { SettingsStore } from '../src/settings.js'
import { readTls, type TlsCredentials } from '../src/tls.js'
import type {
  AbuseReport,
  Address,
  ApiConfig,
  BlockedKey,
  Creating,
  DeletedAddress,
  DnsLookup,
  Domain,
  DomainChecks,
  DomainConfig,
  DomainRepository,
  DomainSummary,
  KeyPair,
  MailCount,
  Member,
  MembershipRequest,
  MxRecord,
  NewAbuseReport,
  NewAddress,
  NewDomain,
  NewOutboundMessage,
  Nip05Host,
  Nip05Lookup,
  OutboundMessage,
  PeriodQuota,
  RecipientOutcome,
  RequestState,
  Sending,
  ServerSettings,
  SharedWith,
  StoredBlob,
  StoredSettings,
  TlsFiles,
} from '../src/types.js'

export const API_HOST = 'app.example.org'

export const domainConfig: DomainConfig = {
  mxHost: 'mx.example.org',
  spfInclude: '_spf.example.org',
  publicIpv4: '192.0.2.10',
  dkimSelector: 'nostrmail',
}

export const apiConfig: ApiConfig = {
  ...domainConfig,
  adminPubkeys: [],
  nostrHost: 'nostr.mx.example.org',
  relayUrl: 'wss://nostr.mx.example.org/',
  blossomUrl: 'https://nostr.mx.example.org',
}

export const testSettings: ServerSettings = {
  maxReceivedMessageBytes: 2 * 1024 * 1024,
  maxSentMessageBytes: 1024 * 1024,
  maxBlobStorageBytes: 16 * 1024 * 1024,
  blossomServers: ['https://blossom.example.org'],
  indexerRelays: ['wss://indexer.example.org/'],
  dnsblZones: [],
  requestWatchers: [],
  allowlistUrl: null,
  quotas: NO_QUOTAS,
}

// The settings of the repository, with these changes stored first.
export function settingsStore(repo: MemoryDomainRepository, changes: Partial<StoredSettings> = {}): SettingsStore {
  repo.storedSettings = { ...repo.storedSettings, ...changes }
  return new SettingsStore(repo, repo.storedSettings)
}

export interface StoredRecipient {
  status: RecipientOutcome['status']
  attempts: number
  nextAttemptAt: Date
  response: string | null
}

export interface StoredOutboundMessage {
  bridgePubkey: string
  wrap: NostrEvent | null
  senderPubkey: string | null
  blobSha256: string | null
  receivedAt: string
  recipients: Map<string, StoredRecipient>
}

export interface StoredAbuseReport {
  report: AbuseReport
  emailId: string
  message: Buffer
}

const NEW_ADDRESS_STATE = { receivedCount: 0, blockedCount: 0, sentCount: 0, blockedSenders: [] as string[] }

export class MemoryDomainRepository implements DomainRepository {
  readonly domains = new Map<string, Domain>()
  readonly addresses = new Map<string, Address>()
  readonly deletedAddresses = new Map<string, DeletedAddress>()
  readonly outbound = new Map<string, StoredOutboundMessage>()
  // Each blob with its pins, by key.
  readonly blobs = new Map<string, StoredBlob & { pins: Map<string, string> }>()
  readonly blockedKeys = new Map<string, BlockedKey>()
  readonly members = new Map<string, Member>()
  readonly requests = new Map<
    string,
    Pick<MembershipRequest, 'message' | 'triedFrom' | 'requestedAt'> & { refused: boolean }
  >()
  // Those whose request was ever refused.
  readonly refusedKeys = new Set<string>()
  listedKeys = new Set<string>()
  quotaUsage: { quota: PeriodQuota; subject: string; amount: number; usedAt: Date }[] = []
  storedSettings: StoredSettings = {
    ...testSettings,
    domainRelay: apiConfig.relayUrl,
    domainBlossomServer: apiConfig.blossomUrl,
  }
  readonly servedDomains = new Set<string>()
  serverKey: KeyPair | null = null
  abuseReports: StoredAbuseReport[] = []
  private lastAbuseReportId = 0
  fail = false

  async findDomain(domain: string): Promise<Domain | null> {
    this.assertAvailable()
    return this.domains.get(domain) ?? null
  }

  async findDomainByBridgePubkey(bridgePubkey: string): Promise<Domain | null> {
    this.assertAvailable()
    return [...this.domains.values()].find((domain) => domain.bridgePubkey === bridgePubkey) ?? null
  }

  async hasServedDomain(domain: string): Promise<boolean> {
    this.assertAvailable()
    return this.servedDomains.has(domain)
  }

  async listDomains(): Promise<DomainSummary[]> {
    this.assertAvailable()
    return [...this.domains.values()]
      .map((domain) => ({
        ...domain,
        addressCount: [...this.addresses.values()].filter((address) => address.domain === domain.domain).length,
      }))
      .sort((left, right) => left.domain.localeCompare(right.domain))
  }

  async createDomain(input: NewDomain): Promise<Domain> {
    this.assertAvailable()
    const domain: Domain = this.domains.get(input.domain) ?? {
      ...input,
      nip05: 'server',
      shared: null,
      creating: 'users',
      sending: 'members',
      catchAllPubkey: null,
      checks: null,
      checkedAt: null,
      createdAt: new Date().toISOString(),
    }
    this.domains.set(input.domain, domain)
    this.servedDomains.add(input.domain)
    return domain
  }

  async recordChecks(domain: string, checks: DomainChecks): Promise<Domain | null> {
    return this.updateDomain(domain, { checks, checkedAt: new Date().toISOString() })
  }

  async setNip05Host(domain: string, nip05: Nip05Host): Promise<Domain | null> {
    return this.updateDomain(domain, { nip05 })
  }

  async setShared(domain: string, shared: SharedWith | null): Promise<Domain | null> {
    return this.updateDomain(domain, { shared })
  }

  async setCreating(domain: string, creating: Creating): Promise<Domain | null> {
    return this.updateDomain(domain, { creating })
  }

  async setSending(domain: string, sending: Sending): Promise<Domain | null> {
    return this.updateDomain(domain, { sending })
  }

  async setCatchAll(domain: string, pubkey: string | null): Promise<Domain | null> {
    return this.updateDomain(domain, { catchAllPubkey: pubkey })
  }

  async listNpubOnlyDomains(): Promise<string[]> {
    return [...this.domains.values()]
      .filter(({ creating }) => creating === 'admins')
      .map((domain) => domain.domain)
      .sort()
  }

  async listReceiveOnlyDomains(pubkey: string): Promise<string[]> {
    return [...this.domains.values()]
      .filter((domain) => !sendsMail(domain) || (domain.sending === 'admins' && domain.catchAllPubkey !== pubkey))
      .map((domain) => domain.domain)
      .sort()
  }

  async listSharedDomains(pubkey: string): Promise<string[]> {
    const listed = await this.isListedKey(pubkey)
    return [...this.domains.values()]
      .filter(({ shared }) => shared === 'everyone' || (shared === 'allowlist' && listed))
      .map((domain) => domain.domain)
      .sort()
  }

  // Mirrors the foreign keys: the addresses and the outbound mail of a domain go away with it.
  async deleteDomain(domain: string): Promise<boolean> {
    this.assertAvailable()
    for (const addresses of [this.addresses, this.deletedAddresses]) {
      for (const [addressKey, address] of addresses) {
        if (address.domain === domain) addresses.delete(addressKey)
      }
    }
    this.dropOutbound(this.domains.get(domain))
    return this.domains.delete(domain)
  }

  async replaceBridgeKey(domain: string, bridgeKey: KeyPair): Promise<Domain | null> {
    this.assertAvailable()
    this.dropOutbound(this.domains.get(domain))
    return this.updateDomain(domain, { bridgePubkey: bridgeKey.pubkey, bridgePrivateKey: bridgeKey.privateKey })
  }

  async listBlockedKeys(): Promise<BlockedKey[]> {
    this.assertAvailable()
    return [...this.blockedKeys.values()]
  }

  async isBlockedKey(pubkey: string): Promise<boolean> {
    this.assertAvailable()
    return this.blockedKeys.has(pubkey)
  }

  async blockKey(pubkey: string): Promise<BlockedKey> {
    this.assertAvailable()
    const blockedKey = this.blockedKeys.get(pubkey) ?? { pubkey, blockedAt: new Date().toISOString() }
    this.blockedKeys.set(pubkey, blockedKey)
    return blockedKey
  }

  async unblockKey(pubkey: string): Promise<boolean> {
    this.assertAvailable()
    return this.blockedKeys.delete(pubkey)
  }

  async listMembers(invitedBy?: string): Promise<Member[]> {
    this.assertAvailable()
    return [...this.members.values()].filter((member) => invitedBy === undefined || member.invitedBy === invitedBy)
  }

  async findMember(pubkey: string): Promise<Member | null> {
    this.assertAvailable()
    return this.members.get(pubkey) ?? null
  }

  async addMember(
    pubkey: string,
    invitedBy: string,
    limit: number | null,
  ): Promise<Member | 'already_member' | 'invitation_limit'> {
    this.assertAvailable()
    const invited = [...this.members.values()].filter((member) => member.invitedBy === invitedBy)
    if (limit !== null && invited.length >= limit) return 'invitation_limit'
    this.requests.delete(pubkey)
    if (this.members.has(pubkey)) return 'already_member'

    const member = { pubkey, invitedBy, joinedAt: new Date().toISOString() }
    this.members.set(pubkey, member)
    return member
  }

  async listRequests(): Promise<MembershipRequest[]> {
    this.assertAvailable()
    return [...this.requests]
      .filter(([pubkey, { refused }]) => !refused && !this.blockedKeys.has(pubkey))
      .map(([pubkey, { message, triedFrom, requestedAt }]) => {
        const created = [...this.addresses.values()].filter((address) => address.createdBy === pubkey)
        const [addressSince = null] = created.map((address) => address.createdAt).sort()
        return { pubkey, message, triedFrom, requestedAt, addressSince }
      })
  }

  async findRequest(pubkey: string): Promise<RequestState | null> {
    this.assertAvailable()
    const request = this.requests.get(pubkey)
    if (!request) return null

    const { message, ...state } = request
    return { ...state, written: message !== null }
  }

  async addRequest(pubkey: string, message: string): Promise<boolean> {
    this.assertAvailable()
    const { message: written = null, triedFrom = null } = this.requests.get(pubkey) ?? {}
    if (written !== null) return false

    this.requests.set(pubkey, { message, triedFrom, requestedAt: new Date().toISOString(), refused: false })
    return true
  }

  async addAttempt(pubkey: string, triedFrom: string): Promise<boolean> {
    this.assertAvailable()
    if (this.requests.has(pubkey)) return false

    this.requests.set(pubkey, { message: null, triedFrom, requestedAt: new Date().toISOString(), refused: false })
    return true
  }

  async refuseRequest(pubkey: string): Promise<boolean> {
    this.assertAvailable()
    const request = this.requests.get(pubkey)
    if (!request || request.refused) return false

    this.requests.set(pubkey, { ...request, message: request.message === null ? null : '', refused: true })
    this.refusedKeys.add(pubkey)
    return true
  }

  async isListedKey(pubkey: string): Promise<boolean> {
    this.assertAvailable()
    return this.listedKeys.has(pubkey) && !this.refusedKeys.has(pubkey)
  }

  async replaceListedKeys(allowlistUrl: string, pubkeys: string[]): Promise<void> {
    this.assertAvailable()
    if (this.storedSettings.allowlistUrl === allowlistUrl) this.listedKeys = new Set(pubkeys)
  }

  async addQuotaUsage(quota: PeriodQuota, subject: string, amount: number): Promise<void> {
    this.assertAvailable()
    this.quotaUsage.push({ quota, subject, amount, usedAt: new Date() })
  }

  async countQuotaUsage(quota: PeriodQuota, subject: string, since: Date): Promise<number> {
    this.assertAvailable()
    return this.quotaUsage
      .filter((usage) => usage.quota === quota && usage.subject === subject && usage.usedAt >= since)
      .reduce((total, usage) => total + usage.amount, 0)
  }

  async pruneQuotaUsage(before: Date): Promise<number> {
    this.assertAvailable()
    const kept = this.quotaUsage.filter((usage) => usage.usedAt >= before)
    const pruned = this.quotaUsage.length - kept.length
    this.quotaUsage = kept
    return pruned
  }

  async findSettings(): Promise<StoredSettings> {
    this.assertAvailable()
    return this.storedSettings
  }

  async updateSettings(settings: StoredSettings): Promise<void> {
    this.assertAvailable()
    if (settings.allowlistUrl !== this.storedSettings.allowlistUrl) this.listedKeys.clear()
    this.storedSettings = settings
  }

  async listAddresses(domain: string): Promise<Address[]> {
    this.assertAvailable()
    return [...this.addresses.values()]
      .filter((address) => address.domain === domain)
      .sort((left, right) => left.localPart.localeCompare(right.localPart))
  }

  async findAddress(domain: string, localPart: string): Promise<Address | null> {
    this.assertAvailable()
    return this.addresses.get(key(domain, localPart)) ?? null
  }

  async listKeyAddresses(pubkey: string): Promise<Address[]> {
    this.assertAvailable()
    return [...this.addresses.values()]
      .filter((address) => address.pubkeys.includes(pubkey))
      .sort((left, right) => left.domain.localeCompare(right.domain) || left.localPart.localeCompare(right.localPart))
  }

  async hasPublicAddress(domain: string, pubkey: string): Promise<boolean> {
    return (await this.listAddresses(domain)).some(
      (address) => address.pubkeys.join() === pubkey && address.enabled && !address.private,
    )
  }

  async putAddress(input: NewAddress): Promise<Address> {
    this.assertAvailable()
    const existing = this.addresses.get(key(input.domain, input.localPart))
    const address = {
      ...NEW_ADDRESS_STATE,
      ...existing,
      ...input,
      createdBy: existing?.pubkeys.join() === input.pubkeys.join() ? existing.createdBy : input.createdBy,
      private: input.private ?? false,
      enabled: input.enabled ?? true,
      createdAt: existing?.createdAt ?? new Date().toISOString(),
    }
    this.addresses.set(key(input.domain, input.localPart), address)
    return address
  }

  async putCreatedAddress(input: NewAddress): Promise<Address | null> {
    this.assertAvailable()
    const existing = this.addresses.get(key(input.domain, input.localPart))
    if (existing && existing.createdBy !== input.createdBy) return null

    const settings = { private: input.private ?? false, enabled: input.enabled ?? true }
    const address = existing
      ? { ...existing, ...settings }
      : { ...NEW_ADDRESS_STATE, ...input, ...settings, createdAt: new Date().toISOString() }
    this.addresses.set(key(input.domain, input.localPart), address)
    return address
  }

  async claimAddress(domain: string, localPart: string, pubkey: string): Promise<boolean> {
    this.assertAvailable()
    if (this.addresses.has(key(domain, localPart)) || this.deletedAddresses.has(key(domain, localPart))) return false

    this.addresses.set(key(domain, localPart), {
      ...NEW_ADDRESS_STATE,
      domain,
      localPart,
      pubkeys: [pubkey],
      createdBy: pubkey,
      private: true,
      enabled: true,
      createdAt: new Date().toISOString(),
    })
    return true
  }

  async deleteAddress(domain: string, localPart: string, createdBy?: string): Promise<boolean> {
    this.assertAvailable()
    const existing = this.addresses.get(key(domain, localPart))
    if (!existing || (createdBy !== undefined && existing.createdBy !== createdBy)) return false

    this.addresses.delete(key(domain, localPart))
    this.deletedAddresses.set(key(domain, localPart), { domain, localPart, deletedAt: new Date().toISOString() })
    return true
  }

  async listDeletedAddresses(domain: string): Promise<DeletedAddress[]> {
    this.assertAvailable()
    return [...this.deletedAddresses.values()]
      .filter((deleted) => deleted.domain === domain)
      .sort((left, right) => left.localPart.localeCompare(right.localPart))
  }

  async isDeletedAddress(domain: string, localPart: string): Promise<boolean> {
    this.assertAvailable()
    return this.deletedAddresses.has(key(domain, localPart))
  }

  async allowDeletedAddresses(domain: string, localPart?: string): Promise<number> {
    this.assertAvailable()
    let allowed = 0
    for (const [deletedKey, deleted] of this.deletedAddresses) {
      if (deleted.domain === domain && (localPart === undefined || deleted.localPart === localPart)) {
        this.deletedAddresses.delete(deletedKey)
        allowed++
      }
    }
    return allowed
  }

  async countMail(domain: string, localPart: string, count: MailCount): Promise<void> {
    this.assertAvailable()
    const address = this.addresses.get(key(domain, localPart))
    if (address) address[`${count}Count`]++
  }

  async blockSender(domain: string, localPart: string, sender: string): Promise<void> {
    this.assertAvailable()
    const address = this.addresses.get(key(domain, localPart))
    if (!address) throw new Error('No such address')
    if (!address.blockedSenders.includes(sender)) address.blockedSenders = [...address.blockedSenders, sender].sort()
  }

  async unblockSender(domain: string, localPart: string, sender: string): Promise<boolean> {
    this.assertAvailable()
    const address = this.addresses.get(key(domain, localPart))
    if (!address?.blockedSenders.includes(sender)) return false

    address.blockedSenders = address.blockedSenders.filter((other) => other !== sender)
    return true
  }

  async hasOutboundMessage(wrapId: string): Promise<boolean> {
    this.assertAvailable()
    return this.outbound.has(wrapId)
  }

  async addOutboundMessage(input: NewOutboundMessage): Promise<void> {
    this.assertAvailable()
    if (this.outbound.has(input.wrapId)) return

    this.outbound.set(input.wrapId, {
      bridgePubkey: input.bridgePubkey,
      wrap: input.wrap,
      senderPubkey: input.senderPubkey,
      blobSha256: input.blobSha256 ?? null,
      receivedAt: new Date().toISOString(),
      recipients: new Map(
        input.recipients.map((address) => [
          address,
          { status: 'pending', attempts: 0, nextAttemptAt: new Date(), response: null },
        ]),
      ),
    })
  }

  async listDueOutboundMessages(
    limit: number,
    except: { wrapIds: string[]; senders: string[] } = { wrapIds: [], senders: [] },
  ): Promise<OutboundMessage[]> {
    this.assertAvailable()
    const now = Date.now()
    const due: OutboundMessage[] = []
    for (const [wrapId, message] of this.outbound) {
      if (except.wrapIds.includes(wrapId) || except.senders.includes(message.senderPubkey ?? '')) continue
      const recipients = [...message.recipients]
        .filter(([, recipient]) => recipient.status === 'pending' && recipient.nextAttemptAt.getTime() <= now)
        .map(([address, { attempts }]) => ({ address, attempts }))
        .sort((left, right) => left.address.localeCompare(right.address))
      if (message.wrap && recipients.length) {
        due.push({
          wrapId,
          bridgePubkey: message.bridgePubkey,
          wrap: message.wrap,
          senderPubkey: message.senderPubkey,
          receivedAt: message.receivedAt,
          recipients,
        })
      }
    }
    return due.slice(0, limit)
  }

  async recordOutcomes(wrapId: string, outcomes: Map<string, RecipientOutcome>): Promise<void> {
    this.assertAvailable()
    const message = this.outbound.get(wrapId)
    if (!message) return

    for (const [address, outcome] of outcomes) {
      const recipient = message.recipients.get(address)
      if (!recipient) continue
      recipient.status = outcome.status
      recipient.response = outcome.response
      recipient.attempts++
      if ('nextAttemptAt' in outcome) recipient.nextAttemptAt = outcome.nextAttemptAt
    }
    if (![...message.recipients.values()].some((recipient) => recipient.status === 'pending')) {
      message.wrap = null
      message.senderPubkey = null
    }
  }

  async pruneOutboundMessages(before: Date): Promise<number> {
    this.assertAvailable()
    let pruned = 0
    for (const [wrapId, message] of this.outbound) {
      const pending = [...message.recipients.values()].some((recipient) => recipient.status === 'pending')
      if (Date.parse(message.receivedAt) < before.getTime() && !pending) {
        this.outbound.delete(wrapId)
        pruned++
      }
    }
    return pruned
  }

  async addBlob(sha256: string, data: Buffer, pinFor: string[]): Promise<void> {
    this.assertAvailable()
    if (!this.blobs.has(sha256)) {
      this.blobs.set(sha256, { sha256, data, uploadedAt: new Date().toISOString(), pins: new Map() })
    }
    await this.pinBlob(sha256, pinFor)
  }

  async pinBlob(sha256: string, pinFor: string[]): Promise<void> {
    this.assertAvailable()
    const blob = this.blobs.get(sha256)
    if (!blob) throw new Error(`No blob ${sha256} to pin`)
    for (const pubkey of pinFor) {
      if (!blob.pins.has(pubkey)) blob.pins.set(pubkey, new Date().toISOString())
    }
  }

  async findPin(sha256: string, pubkey: string): Promise<string | null> {
    this.assertAvailable()
    return this.blobs.get(sha256)?.pins.get(pubkey) ?? null
  }

  async unpinBlob(sha256: string, pubkey: string): Promise<boolean> {
    this.assertAvailable()
    const blob = this.blobs.get(sha256)
    if (!blob?.pins.delete(pubkey)) return false

    const waiting = [...this.outbound.values()].some(
      (message) =>
        message.blobSha256 === sha256 &&
        [...message.recipients.values()].some((recipient) => recipient.status === 'pending'),
    )
    if (!blob.pins.size && !waiting) this.blobs.delete(sha256)
    return true
  }

  async countBlobBytes(): Promise<number> {
    this.assertAvailable()
    return [...this.blobs.values()].reduce((total, blob) => total + blob.data.length, 0)
  }

  async findBlob(sha256: string): Promise<StoredBlob | null> {
    this.assertAvailable()
    const blob = this.blobs.get(sha256)
    return blob ? { sha256: blob.sha256, data: blob.data, uploadedAt: blob.uploadedAt } : null
  }

  async wakeBlobRecipients(sha256: string): Promise<number> {
    this.assertAvailable()
    let woken = 0
    for (const message of this.outbound.values()) {
      if (message.blobSha256 !== sha256) continue
      for (const recipient of message.recipients.values()) {
        if (recipient.status !== 'pending') continue
        recipient.nextAttemptAt = new Date()
        woken++
      }
    }
    return woken
  }

  async pruneBlobs(before: Date): Promise<number> {
    this.assertAvailable()
    const messages = [...this.outbound.values()]
    let pruned = 0
    for (const [sha256, blob] of this.blobs) {
      const taking = messages.filter((message) => message.blobSha256 === sha256)
      const pending = taking.some((message) =>
        [...message.recipients.values()].some((recipient) => recipient.status === 'pending'),
      )
      if (!pending && (Date.parse(blob.uploadedAt) < before.getTime() || taking.length)) {
        this.blobs.delete(sha256)
        pruned++
      }
    }
    return pruned
  }

  async addAbuseReport({ emailId, message, ...input }: NewAbuseReport): Promise<void> {
    this.assertAvailable()
    if (this.abuseReports.some((kept) => kept.report.domain === input.domain && kept.emailId === emailId)) return

    const report = {
      ...input,
      id: ++this.lastAbuseReportId,
      size: message.length,
      receivedAt: new Date().toISOString(),
    }
    this.abuseReports.push({ report, emailId, message })
  }

  async listAbuseReports(): Promise<AbuseReport[]> {
    this.assertAvailable()
    return this.abuseReports.map(({ report }) => report).reverse()
  }

  async findAbuseMessage(id: number): Promise<Buffer | null> {
    this.assertAvailable()
    return this.abuseReports.find(({ report }) => report.id === id)?.message ?? null
  }

  async deleteAbuseReport(id: number): Promise<boolean> {
    this.assertAvailable()
    const kept = this.abuseReports.filter(({ report }) => report.id !== id)
    const deleted = kept.length < this.abuseReports.length
    this.abuseReports = kept
    return deleted
  }

  async findOrCreateServerKey(generated: KeyPair): Promise<KeyPair> {
    this.assertAvailable()
    this.serverKey ??= generated
    return this.serverKey
  }

  private updateDomain(domain: string, changes: Partial<Domain>): Domain | null {
    this.assertAvailable()
    const current = this.domains.get(domain)
    if (!current) return null

    const next = { ...current, ...changes }
    this.domains.set(domain, next)
    return next
  }

  private dropOutbound(domain: Domain | undefined): void {
    for (const [wrapId, message] of this.outbound) {
      if (message.bridgePubkey === domain?.bridgePubkey) this.outbound.delete(wrapId)
    }
  }

  private assertAvailable(): void {
    if (this.fail) throw new Error('database unavailable')
  }
}

export function newDomain(domain: string): NewDomain {
  const bridge = generateKeyPair()
  return {
    domain,
    dkimSelector: 'nostrmail',
    dkimPublicKey: 'public',
    dkimPrivateKey: 'private',
    bridgePubkey: bridge.pubkey,
    bridgePrivateKey: bridge.privateKey,
    blossomServers: testSettings.blossomServers,
  }
}

export const SENDING: DomainChecks = {
  mx: { status: 'missing', found: [] },
  nip05: { status: 'missing', found: [] },
  spf: { status: 'ok', found: [] },
  dkim: { status: 'ok', found: [] },
  dmarc: { status: 'missing', found: [] },
}

// Stores a domain whose SPF and DKIM records were found, with a real DKIM key, and alice@, which an admin gave these
// keys.
export async function sendingDomain(repo: DomainRepository, domain: string, ...alice: string[]): Promise<Domain> {
  const dkim = await generateDkimKeyPair()
  await repo.createDomain({ ...newDomain(domain), dkimPublicKey: dkim.publicKey, dkimPrivateKey: dkim.privateKey })
  const sending = await repo.recordChecks(domain, SENDING)
  if (!sending) throw new Error(`The domain ${domain} disappeared`)

  if (alice.length) await repo.putAddress({ domain, localPart: 'alice', pubkeys: alice, createdBy: signer().pubkey })
  return sending
}

interface OutboundOptions {
  mailFrom?: string
  rcptTo?: string[]
  content?: string
  tags?: string[][]
}

// A kind 1301 rumor gift wrapped to a domain key, as a Nostr Mail client sends mail for legacy recipients.
export function outboundWrap(sender: Signer, bridgePubkey: string, options: OutboundOptions = {}): NostrEvent {
  const mailFrom = options.mailFrom ?? 'alice@example.com'
  const tags = [
    ['p', bridgePubkey],
    ['mail-from', mailFrom],
    ...(options.rcptTo ?? ['bob@remote.example']).map((address) => ['rcpt-to', address]),
    ...(options.tags ?? []),
  ]
  const content = options.content ?? `From: Alice <${mailFrom}>\nTo: bob@remote.example\nSubject: Hi\n\nHello Bob\n`
  return wrapEvent({ kind: 1301, tags, content }, sender.sk, bridgePubkey)
}

// Stores a domain no check was run for.
export async function connectDomain(repo: DomainRepository, domain: string): Promise<Domain> {
  return repo.createDomain(newDomain(domain))
}

export class FakeDns implements DnsLookup {
  readonly txtRecords = new Map<string, string[]>()
  readonly mxRecords = new Map<string, MxRecord[]>()
  readonly addressRecords = new Map<string, string[]>()
  // By IP address.
  readonly ptrRecords = new Map<string, string[]>()
  readonly failing = new Set<string>()

  // The same records, answered like dns.promises.resolve.
  readonly resolve: DNSResolver = async (name, rrtype) => {
    this.assertResolvable(name)
    const addresses = this.addressRecords.get(name) ?? []
    const answers: Record<string, unknown[]> = {
      TXT: (this.txtRecords.get(name) ?? []).map((value) => [value]),
      MX: this.mxRecords.get(name) ?? [],
      A: addresses.filter((address) => isIPv4(address)),
      AAAA: addresses.filter((address) => isIPv6(address)),
    }
    const found = answers[rrtype] ?? []
    if (!found.length) throw Object.assign(new Error(`query${rrtype} ENODATA ${name}`), { code: 'ENODATA' })
    return found as Awaited<ReturnType<DNSResolver>>
  }

  async txt(name: string): Promise<string[]> {
    this.assertResolvable(name)
    return this.txtRecords.get(name) ?? []
  }

  async mx(name: string): Promise<MxRecord[]> {
    this.assertResolvable(name)
    return this.mxRecords.get(name) ?? []
  }

  async addresses(name: string): Promise<string[]> {
    this.assertResolvable(name)
    return this.addressRecords.get(name) ?? []
  }

  async reverse(address: string): Promise<string[]> {
    this.assertResolvable(address)
    return this.ptrRecords.get(address) ?? []
  }

  private assertResolvable(name: string): void {
    if (this.failing.has(name)) throw Object.assign(new Error(`queryTxt ESERVFAIL ${name}`), { code: 'ESERVFAIL' })
  }
}

export type Nip05Answers = Record<string, Awaited<ReturnType<Nip05Lookup>>>

// Answers the nostr.json of each domain, keyed by NIP-05 address: anything else lists nothing.
export function fakeNip05(answers: Nip05Answers = {}): Nip05Lookup {
  return async (domain, name) => answers[`${name}@${domain}`] ?? { pubkey: null }
}

// Answers the TXT lookups of mailauth like dns.promises.resolve, any other name does not exist.
export class FakeAuthDns {
  readonly txtRecords = new Map<string, string[]>()
  readonly timingOut = new Set<string>()

  readonly resolve: DNSResolver = async (name, rrtype) => {
    if (this.timingOut.has(name))
      throw Object.assign(new Error(`query${rrtype} ETIMEOUT ${name}`), { code: 'ETIMEOUT' })
    const values = rrtype === 'TXT' ? this.txtRecords.get(name) : undefined
    if (!values) throw Object.assign(new Error(`query${rrtype} ENOTFOUND ${name}`), { code: 'ENOTFOUND' })
    return values.map((value) => [value])
  }
}

export class FakeRelayNetwork implements RelayNetwork {
  readonly inboxRelays = new Map<string, string[]>()
  readonly blossomServers = new Map<string, string[]>()
  readonly inboxServers = new Map<string, string[]>()
  readonly languages = new Map<string, string[]>()
  // Whom each key follows.
  readonly follows = new Map<string, string[]>()
  readonly down = new Set<string>()
  // The reason each relay answers for refusing every event.
  readonly refusing = new Map<string, string>()
  readonly published: { relays: string[]; event: NostrEvent; authPubkey: string }[] = []

  async findInbox(pubkey: string): Promise<Inbox> {
    const blossomServers = this.blossomServers.get(pubkey) ?? []
    const inboxServers = this.inboxServers.get(pubkey) ?? []
    return {
      relays: this.inboxRelays.get(pubkey) ?? [],
      blossomServers,
      inboxServers: inboxServers.length ? inboxServers : blossomServers,
      languages: this.languages.get(pubkey) ?? [],
    }
  }

  async countFollowers(pubkeys: string[], followers: string[]): Promise<Map<string, number> | null> {
    const lists = followers.flatMap((follower) => {
      const followed = this.follows.get(follower)
      return followed ? [followed] : []
    })
    if (!lists.length) return null
    return new Map(pubkeys.map((pubkey) => [pubkey, lists.filter((list) => list.includes(pubkey)).length]))
  }

  async publish(relays: string[], event: NostrEvent, authKey: Uint8Array): Promise<PublishResult> {
    this.published.push({ relays, event, authPubkey: getPublicKey(authKey) })
    const reasonOf = (relay: string) =>
      this.down.has(relay) ? 'connection failure: connection failed' : this.refusing.get(relay)
    return {
      accepted: relays.filter((relay) => reasonOf(relay) === undefined),
      refused: relays.flatMap((relay) => {
        const reason = reasonOf(relay)
        return reason === undefined ? [] : [{ relay, reason }]
      }),
    }
  }
}

export class FakeBlobStore implements BlobStore {
  readonly down = new Set<string>()
  readonly uploads: { servers: Map<string, string[]>; blob: EncryptedBlob; authPubkey: string }[] = []
  // What each server holds, by hash.
  readonly stored = new Map<string, Map<string, Buffer>>()
  readonly downloads: string[][] = []

  async upload(servers: Map<string, string[]>, blob: EncryptedBlob, authKey: Uint8Array): Promise<string[]> {
    this.uploads.push({ servers, blob, authPubkey: getPublicKey(authKey) })
    return [...servers.keys()].filter((server) => !this.down.has(server))
  }

  async download(servers: string[], sha256: string): Promise<Buffer | null> {
    this.downloads.push(servers)
    for (const server of servers) {
      const bytes = this.stored.get(server)?.get(sha256)
      if (bytes && !this.down.has(server)) return bytes
    }
    return null
  }

  store(server: string, blob: EncryptedBlob): void {
    this.stored.set(server, new Map([...(this.stored.get(server) ?? []), [blob.sha256, blob.bytes]]))
  }
}

// The default `maxEventSize` of strfry.
export const STRFRY_MAX_EVENT_BYTES = 65536

export function jsonBytes(value: unknown): number {
  return Buffer.byteLength(JSON.stringify(value))
}

// Decrypts a gift wrap (NIP-59) down to its seal and rumor.
export function openWrap(wrap: NostrEvent, secretKey: Uint8Array): { seal: NostrEvent; rumor: NostrEvent } {
  const seal = JSON.parse(decrypt(wrap.content, getConversationKey(secretKey, wrap.pubkey)))
  const rumor = JSON.parse(decrypt(seal.content, getConversationKey(secretKey, seal.pubkey)))
  return { seal, rumor }
}

export interface Signer {
  sk: Uint8Array
  pubkey: string
}

export function signer(): Signer {
  const sk = generateSecretKey()
  return { sk, pubkey: getPublicKey(sk) }
}

interface TokenOptions {
  method: string
  path: string
  host?: string
  createdAt?: number
  kind?: number
  // The JSON body, whose hash goes in a payload tag.
  payload?: object
}

// The `Authorization: Nostr <base64>` value for a NIP-98 request on API_HOST.
export function authorization(sk: Uint8Array, options: TokenOptions): string {
  const event = finalizeEvent(
    {
      kind: options.kind ?? NIP98_KIND,
      created_at: options.createdAt ?? Math.floor(Date.now() / 1000),
      tags: [
        ['u', `https://${options.host ?? API_HOST}${options.path}`],
        ['method', options.method],
        ...(options.payload ? [['payload', sha256Hex(JSON.stringify(options.payload))]] : []),
      ],
      content: '',
    },
    sk,
  )

  return `Nostr ${Buffer.from(JSON.stringify(event)).toString('base64')}`
}

export type App = ReturnType<typeof buildApp>

export function request(
  app: App,
  user: Signer,
  method: 'GET' | 'PUT' | 'PATCH' | 'POST' | 'DELETE',
  path: string,
  payload?: object,
) {
  return app.inject({
    method,
    url: path,
    headers: { host: API_HOST, authorization: authorization(user.sk, { method, path, payload }) },
    payload,
  })
}

function key(domain: string, id: string): string {
  return `${domain}:${id}`
}

const FINAL_LINE = /^\d{3} .*\r\n/m

// Returns a function that resolves with the next complete SMTP reply on the socket.
export function replyReader(socket: Socket): () => Promise<string> {
  let buffer = ''
  let notify = () => {}
  socket.setEncoding('utf8')
  socket.on('data', (chunk: string) => {
    buffer += chunk
    notify()
  })

  return async () => {
    let end = FINAL_LINE.exec(buffer)
    while (!end) {
      await new Promise<void>((resolve) => {
        notify = resolve
      })
      end = FINAL_LINE.exec(buffer)
    }
    const text = buffer.slice(0, end.index + end[0].length)
    buffer = buffer.slice(text.length)
    return text
  }
}

// Self-signed test certificates for mx.example.org: tls-a and tls-b.
export function fixtureTlsFiles(name: 'a' | 'b'): TlsFiles {
  const path = (extension: string) => fileURLToPath(new URL(`./fixtures/tls-${name}.${extension}`, import.meta.url))
  return { certFile: path('crt'), keyFile: path('key') }
}

export function readFixtureTls(name: 'a' | 'b'): Promise<TlsCredentials> {
  return readTls(fixtureTlsFiles(name))
}
