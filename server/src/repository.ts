import type { NostrEvent } from 'nostr-tools/pure'
import pg from 'pg'
import type {
  AbuseReport,
  Address,
  BlockedKey,
  Creating,
  DeletedAddress,
  Domain,
  DomainChecks,
  DomainRepository,
  DomainSummary,
  KeyPair,
  MailCount,
  Member,
  MembershipRequest,
  NewAbuseReport,
  NewAddress,
  NewDomain,
  NewOutboundMessage,
  Nip05Host,
  OutboundMessage,
  PeriodQuota,
  Quotas,
  RecipientOutcome,
  RequestState,
  Sending,
  SharedWith,
  StoredBlob,
  StoredSettings,
} from './types.js'

const PIN_BLOB =
  'insert into blob_pins (sha256, pubkey) select $1, unnest($2::text[]) on conflict (sha256, pubkey) do nothing'

const DOMAIN_COLUMNS = `
  domain, dkim_selector, dkim_public_key, dkim_private_key, bridge_pubkey, bridge_private_key, blossom_servers,
  nip05, shared, creating, sending, catch_all_pubkey, checks, checked_at, created_at
`

const ADDRESS_COLUMNS = `
  domain, local_part, pubkeys, created_by, private, enabled, received_count, blocked_count, sent_count, created_at,
  array(
    select sender from blocked_senders b
    where b.domain = addresses.domain and b.local_part = addresses.local_part
    order by sender
  ) as blocked_senders
`

// A key may write once after a refused attempt, which makes its request wait again.
const UNREFUSED = '(refused_at is null or refused_at < requested_at)'
const COUNT_COLUMNS: Record<MailCount, string> = {
  received: 'received_count',
  blocked: 'blocked_count',
  sent: 'sent_count',
}

const ABUSE_REPORT_COLUMNS = 'id, domain, mail_from, header_from, subject, octet_length(message) as size, received_at'

interface DomainRow {
  domain: string
  dkim_selector: string
  dkim_public_key: string
  dkim_private_key: string
  bridge_pubkey: string
  bridge_private_key: string
  blossom_servers: string[]
  nip05: Nip05Host
  shared: SharedWith | null
  creating: Creating
  sending: Sending
  catch_all_pubkey: string | null
  checks: DomainChecks | null
  checked_at: Date | null
  created_at: Date
}

interface AddressRow {
  domain: string
  local_part: string
  pubkeys: string[]
  created_by: string
  private: boolean
  enabled: boolean
  received_count: number
  blocked_count: number
  sent_count: number
  blocked_senders: string[]
  created_at: Date
}

interface DeletedAddressRow {
  domain: string
  local_part: string
  deleted_at: Date
}

interface BlockedKeyRow {
  pubkey: string
  blocked_at: Date
}

interface MemberRow {
  pubkey: string
  invited_by: string
  joined_at: Date
}

interface MembershipRequestRow {
  pubkey: string
  message: string | null
  tried_from: string | null
  requested_at: Date
  address_since: Date | null
}

interface SettingsRow {
  max_received_message_bytes: number
  max_sent_message_bytes: number
  // A bigint, which pg returns as a string.
  max_blob_storage_bytes: string
  blossom_servers: string[]
  domain_relay: string | null
  domain_blossom_server: string | null
  indexer_relays: string[]
  dnsbl_zones: string[]
  request_watchers: string[]
  allowlist_url: string | null
  quotas: Quotas
}

interface BlobRow {
  sha256: string
  data: Buffer
  uploaded_at: Date
}

interface AbuseReportRow {
  id: number
  domain: string
  mail_from: string
  header_from: string
  subject: string
  size: number
  received_at: Date
}

interface OutboundMessageRow {
  wrap_id: string
  bridge_pubkey: string
  wrap: NostrEvent
  sender_pubkey: string | null
  received_at: Date
  recipients: { address: string; attempts: number }[]
}

export class PgDomainRepository implements DomainRepository {
  private readonly pool: pg.Pool

  constructor(databaseUrl: string) {
    this.pool = new pg.Pool({ connectionString: databaseUrl })
    // Unheard, the end of an idle connection would stop the process. The next query opens another.
    this.pool.on('error', () => {})
  }

  async findDomain(domain: string): Promise<Domain | null> {
    const result = await this.pool.query<DomainRow>(`select ${DOMAIN_COLUMNS} from domains where domain = $1`, [domain])
    return result.rows[0] ? toDomain(result.rows[0]) : null
  }

  async findDomainByBridgePubkey(bridgePubkey: string): Promise<Domain | null> {
    const result = await this.pool.query<DomainRow>(`select ${DOMAIN_COLUMNS} from domains where bridge_pubkey = $1`, [
      bridgePubkey,
    ])
    return result.rows[0] ? toDomain(result.rows[0]) : null
  }

  async hasServedDomain(domain: string): Promise<boolean> {
    const result = await this.pool.query('select 1 from served_domains where domain = $1', [domain])
    return (result.rowCount ?? 0) > 0
  }

  async listDomains(): Promise<DomainSummary[]> {
    const result = await this.pool.query<DomainRow & { address_count: number }>(
      `
        select ${DOMAIN_COLUMNS},
               (select count(*) from addresses a where a.domain = domains.domain)::int as address_count
        from domains
        order by domain asc
      `,
    )
    return result.rows.map((row) => ({ ...toDomain(row), addressCount: row.address_count }))
  }

  async createDomain(input: NewDomain): Promise<Domain> {
    const created = await this.transaction(async (client) => {
      const result = await client.query<DomainRow>(
        `
          insert into domains (
            domain, dkim_selector, dkim_public_key, dkim_private_key, bridge_pubkey, bridge_private_key, blossom_servers
          )
          values ($1, $2, $3, $4, $5, $6, $7)
          on conflict (domain) do nothing
          returning ${DOMAIN_COLUMNS}
        `,
        [
          input.domain,
          input.dkimSelector,
          input.dkimPublicKey,
          input.dkimPrivateKey,
          input.bridgePubkey,
          input.bridgePrivateKey,
          input.blossomServers,
        ],
      )
      await client.query('insert into served_domains (domain) values ($1) on conflict (domain) do nothing', [
        input.domain,
      ])
      return result.rows[0]
    })
    if (created) return toDomain(created)

    const existing = await this.findDomain(input.domain)
    if (!existing) throw new Error(`${input.domain} disappeared while being connected`)
    return existing
  }

  recordChecks(domain: string, checks: DomainChecks): Promise<Domain | null> {
    return this.updateDomain(domain, 'checks = $2, checked_at = now()', [JSON.stringify(checks)])
  }

  setNip05Host(domain: string, nip05: Nip05Host): Promise<Domain | null> {
    return this.updateDomain(domain, 'nip05 = $2', [nip05])
  }

  setShared(domain: string, shared: SharedWith | null): Promise<Domain | null> {
    return this.updateDomain(domain, 'shared = $2', [shared])
  }

  setCreating(domain: string, creating: Creating): Promise<Domain | null> {
    return this.updateDomain(domain, 'creating = $2', [creating])
  }

  setSending(domain: string, sending: Sending): Promise<Domain | null> {
    return this.updateDomain(domain, 'sending = $2', [sending])
  }

  setCatchAll(domain: string, pubkey: string | null): Promise<Domain | null> {
    return this.updateDomain(domain, 'catch_all_pubkey = $2', [pubkey])
  }

  async listSharedDomains(pubkey: string): Promise<string[]> {
    const audiences: SharedWith[] = (await this.isListedKey(pubkey)) ? ['allowlist', 'everyone'] : ['everyone']
    const result = await this.pool.query<{ domain: string }>(
      'select domain from domains where shared = any($1) order by domain asc',
      [audiences],
    )
    return result.rows.map((row) => row.domain)
  }

  async listNpubOnlyDomains(): Promise<string[]> {
    const result = await this.pool.query<{ domain: string }>(
      "select domain from domains where creating = 'admins' order by domain asc",
    )
    return result.rows.map((row) => row.domain)
  }

  // The checks are those of sendsMail in records.ts.
  async listReceiveOnlyDomains(pubkey: string): Promise<string[]> {
    const result = await this.pool.query<{ domain: string }>(
      `
        select domain from domains
        where (sending = 'admins' and catch_all_pubkey is distinct from $1)
          or checks #>> '{spf,status}' is distinct from 'ok'
          or checks #>> '{dkim,status}' is distinct from 'ok'
        order by domain asc
      `,
      [pubkey],
    )
    return result.rows.map((row) => row.domain)
  }

  async deleteDomain(domain: string): Promise<boolean> {
    const result = await this.pool.query('delete from domains where domain = $1', [domain])
    return (result.rowCount ?? 0) > 0
  }

  async replaceBridgeKey(domain: string, bridgeKey: KeyPair): Promise<Domain | null> {
    return this.transaction(async (client) => {
      await client.query(
        'delete from outbound_messages where bridge_pubkey = (select bridge_pubkey from domains where domain = $1)',
        [domain],
      )
      return this.updateDomain(
        domain,
        'bridge_pubkey = $2, bridge_private_key = $3',
        [bridgeKey.pubkey, bridgeKey.privateKey],
        client,
      )
    })
  }

  async listBlockedKeys(): Promise<BlockedKey[]> {
    const result = await this.pool.query<BlockedKeyRow>(
      'select pubkey, blocked_at from blocked_keys order by blocked_at asc, pubkey asc',
    )
    return result.rows.map(toBlockedKey)
  }

  async isBlockedKey(pubkey: string): Promise<boolean> {
    const result = await this.pool.query('select 1 from blocked_keys where pubkey = $1', [pubkey])
    return (result.rowCount ?? 0) > 0
  }

  async blockKey(pubkey: string): Promise<BlockedKey> {
    await this.pool.query('insert into blocked_keys (pubkey) values ($1) on conflict (pubkey) do nothing', [pubkey])
    const result = await this.pool.query<BlockedKeyRow>(
      'select pubkey, blocked_at from blocked_keys where pubkey = $1',
      [pubkey],
    )
    if (!result.rows[0]) throw new Error(`The blocked key ${pubkey} disappeared while being created`)
    return toBlockedKey(result.rows[0])
  }

  async unblockKey(pubkey: string): Promise<boolean> {
    const result = await this.pool.query('delete from blocked_keys where pubkey = $1', [pubkey])
    return (result.rowCount ?? 0) > 0
  }

  async listMembers(invitedBy?: string): Promise<Member[]> {
    const result = await this.pool.query<MemberRow>(
      `
        select pubkey, invited_by, joined_at from members
        where invited_by = coalesce($1, invited_by)
        order by joined_at asc, pubkey asc
      `,
      [invitedBy ?? null],
    )
    return result.rows.map(toMember)
  }

  async findMember(pubkey: string): Promise<Member | null> {
    const result = await this.pool.query<MemberRow>(
      'select pubkey, invited_by, joined_at from members where pubkey = $1',
      [pubkey],
    )
    return result.rows[0] ? toMember(result.rows[0]) : null
  }

  async addMember(
    pubkey: string,
    invitedBy: string,
    limit: number | null,
  ): Promise<Member | 'already_member' | 'invitation_limit'> {
    return this.transaction(async (client) => {
      if (limit !== null) {
        // One invitation of a member at a time, or several sent together would each count the same ones.
        await client.query('select 1 from members where pubkey = $1 for update', [invitedBy])
        const invited = await client.query<{ count: number }>(
          'select count(*)::int as count from members where invited_by = $1',
          [invitedBy],
        )
        if (invited.rows[0].count >= limit) return 'invitation_limit'
      }

      await client.query('delete from membership_requests where pubkey = $1', [pubkey])
      const result = await client.query<MemberRow>(
        `
          insert into members (pubkey, invited_by) values ($1, $2)
          on conflict (pubkey) do nothing
          returning pubkey, invited_by, joined_at
        `,
        [pubkey, invitedBy],
      )
      return result.rows[0] ? toMember(result.rows[0]) : 'already_member'
    })
  }

  async listRequests(): Promise<MembershipRequest[]> {
    const result = await this.pool.query<MembershipRequestRow>(
      `
        select pubkey, message, tried_from, requested_at,
               (select min(created_at) from addresses a where a.created_by = r.pubkey) as address_since
        from membership_requests r
        where ${UNREFUSED} and not exists (select 1 from blocked_keys b where b.pubkey = r.pubkey)
        order by requested_at asc, pubkey asc
      `,
    )
    return result.rows.map((row) => ({
      pubkey: row.pubkey,
      message: row.message,
      triedFrom: row.tried_from,
      requestedAt: row.requested_at.toISOString(),
      addressSince: row.address_since?.toISOString() ?? null,
    }))
  }

  async findRequest(pubkey: string): Promise<RequestState | null> {
    const result = await this.pool.query<{
      tried_from: string | null
      requested_at: Date
      refused: boolean
      written: boolean
    }>(
      `
        select tried_from, requested_at, not ${UNREFUSED} as refused, message is not null as written
        from membership_requests where pubkey = $1
      `,
      [pubkey],
    )
    const row = result.rows[0]
    if (!row) return null

    const { tried_from: triedFrom, requested_at: requestedAt, refused, written } = row
    return { triedFrom, requestedAt: requestedAt.toISOString(), refused, written }
  }

  async addRequest(pubkey: string, message: string): Promise<boolean> {
    const result = await this.pool.query(
      `
        insert into membership_requests (pubkey, message) values ($1, $2)
        on conflict (pubkey) do update set message = excluded.message, requested_at = now()
        where membership_requests.message is null
      `,
      [pubkey, message],
    )
    return (result.rowCount ?? 0) > 0
  }

  async addAttempt(pubkey: string, triedFrom: string): Promise<boolean> {
    const result = await this.pool.query(
      'insert into membership_requests (pubkey, tried_from) values ($1, $2) on conflict (pubkey) do nothing',
      [pubkey, triedFrom],
    )
    return (result.rowCount ?? 0) > 0
  }

  async refuseRequest(pubkey: string): Promise<boolean> {
    const result = await this.pool.query(
      // A null message stays null: the key has not written yet.
      `update membership_requests set refused_at = now(), message = left(message, 0) where pubkey = $1 and ${UNREFUSED}`,
      [pubkey],
    )
    return (result.rowCount ?? 0) > 0
  }

  async isListedKey(pubkey: string): Promise<boolean> {
    const result = await this.pool.query(
      `
        select 1 from listed_keys l
        where pubkey = $1 and not exists (
          select 1 from membership_requests r where r.pubkey = l.pubkey and r.refused_at is not null
        )
      `,
      [pubkey],
    )
    return (result.rowCount ?? 0) > 0
  }

  async replaceListedKeys(allowlistUrl: string, pubkeys: string[]): Promise<void> {
    await this.transaction(async (client) => {
      const current = await client.query('select 1 from server_settings where allowlist_url = $1 for update', [
        allowlistUrl,
      ])
      if (!current.rowCount) return

      await client.query(
        `
          delete from listed_keys l
          where not exists (select 1 from unnest($1::text[]) as k (pubkey) where k.pubkey = l.pubkey)
        `,
        [pubkeys],
      )
      await client.query('insert into listed_keys (pubkey) select unnest($1::text[]) on conflict (pubkey) do nothing', [
        pubkeys,
      ])
    })
  }

  async addQuotaUsage(quota: PeriodQuota, subject: string, amount: number): Promise<void> {
    await this.pool.query('insert into quota_usage (quota, subject, amount) values ($1, $2, $3)', [
      quota,
      subject,
      amount,
    ])
  }

  async countQuotaUsage(quota: PeriodQuota, subject: string, since: Date): Promise<number> {
    const result = await this.pool.query<{ used: number }>(
      `
        select coalesce(sum(amount), 0)::int as used from quota_usage
        where quota = $1 and subject = $2 and used_at >= $3
      `,
      [quota, subject, since],
    )
    return result.rows[0].used
  }

  async pruneQuotaUsage(before: Date): Promise<number> {
    const result = await this.pool.query('delete from quota_usage where used_at < $1', [before])
    return result.rowCount ?? 0
  }

  async findSettings(): Promise<StoredSettings> {
    const result = await this.pool.query<SettingsRow>(
      `select max_received_message_bytes, max_sent_message_bytes, max_blob_storage_bytes, blossom_servers, domain_relay,
        domain_blossom_server, indexer_relays, dnsbl_zones, request_watchers, allowlist_url, quotas from server_settings`,
    )
    const row = result.rows[0]
    return {
      maxReceivedMessageBytes: row.max_received_message_bytes,
      maxSentMessageBytes: row.max_sent_message_bytes,
      maxBlobStorageBytes: Number(row.max_blob_storage_bytes),
      blossomServers: row.blossom_servers,
      domainRelay: row.domain_relay,
      domainBlossomServer: row.domain_blossom_server,
      indexerRelays: row.indexer_relays,
      dnsblZones: row.dnsbl_zones,
      requestWatchers: row.request_watchers,
      allowlistUrl: row.allowlist_url,
      quotas: row.quotas,
    }
  }

  async updateSettings(settings: StoredSettings): Promise<void> {
    await this.transaction(async (client) => {
      const before = await client.query<Pick<SettingsRow, 'allowlist_url'>>(
        'select allowlist_url from server_settings for update',
      )
      if (before.rows[0].allowlist_url !== settings.allowlistUrl) await client.query('delete from listed_keys')

      await client.query(
        `update server_settings set max_sent_message_bytes = $1, blossom_servers = $2, domain_relay = $3,
          domain_blossom_server = $4, indexer_relays = $5, quotas = $6, max_blob_storage_bytes = $7, dnsbl_zones = $8,
          request_watchers = $9, max_received_message_bytes = $10, allowlist_url = $11`,
        [
          settings.maxSentMessageBytes,
          settings.blossomServers,
          settings.domainRelay,
          settings.domainBlossomServer,
          settings.indexerRelays,
          JSON.stringify(settings.quotas),
          settings.maxBlobStorageBytes,
          settings.dnsblZones,
          settings.requestWatchers,
          settings.maxReceivedMessageBytes,
          settings.allowlistUrl,
        ],
      )
    })
  }

  async listAddresses(domain: string): Promise<Address[]> {
    const result = await this.pool.query<AddressRow>(
      `select ${ADDRESS_COLUMNS} from addresses where domain = $1 order by local_part asc`,
      [domain],
    )
    return result.rows.map(toAddress)
  }

  async findAddress(domain: string, localPart: string): Promise<Address | null> {
    const result = await this.pool.query<AddressRow>(
      `select ${ADDRESS_COLUMNS} from addresses where domain = $1 and local_part = $2`,
      [domain, localPart],
    )
    return result.rows[0] ? toAddress(result.rows[0]) : null
  }

  async listKeyAddresses(pubkey: string): Promise<Address[]> {
    const result = await this.pool.query<AddressRow>(
      `select ${ADDRESS_COLUMNS} from addresses where $1 = any(pubkeys) order by domain asc, local_part asc`,
      [pubkey],
    )
    return result.rows.map(toAddress)
  }

  async hasPublicAddress(domain: string, pubkey: string): Promise<boolean> {
    const result = await this.pool.query(
      'select 1 from addresses where domain = $1 and pubkeys = array[$2::text] and enabled and not private limit 1',
      [domain, pubkey],
    )
    return result.rows.length > 0
  }

  async putAddress(input: NewAddress): Promise<Address> {
    const result = await this.pool.query<AddressRow>(
      `
        insert into addresses (domain, local_part, pubkeys, created_by, private, enabled)
        values ($1, $2, $3, $4, $5, $6)
        on conflict (domain, local_part) do update
        set pubkeys = excluded.pubkeys, private = excluded.private, enabled = excluded.enabled,
            created_by = case when addresses.pubkeys = excluded.pubkeys then addresses.created_by
                              else excluded.created_by end
        returning ${ADDRESS_COLUMNS}
      `,
      [input.domain, input.localPart, input.pubkeys, input.createdBy, input.private ?? false, input.enabled ?? true],
    )
    return toAddress(result.rows[0])
  }

  async putCreatedAddress(input: NewAddress): Promise<Address | null> {
    const result = await this.pool.query<AddressRow>(
      `
        insert into addresses (domain, local_part, pubkeys, created_by, private, enabled)
        values ($1, $2, $3, $4, $5, $6)
        on conflict (domain, local_part) do update
        set private = excluded.private, enabled = excluded.enabled
        where addresses.created_by = excluded.created_by
        returning ${ADDRESS_COLUMNS}
      `,
      [input.domain, input.localPart, input.pubkeys, input.createdBy, input.private ?? false, input.enabled ?? true],
    )
    return result.rows[0] ? toAddress(result.rows[0]) : null
  }

  async claimAddress(domain: string, localPart: string, pubkey: string): Promise<boolean> {
    const result = await this.pool.query(
      `
        insert into addresses (domain, local_part, pubkeys, created_by, private)
        select $1, $2, array[$3::text], $3, true
        where not exists (select 1 from deleted_addresses where domain = $1 and local_part = $2)
        on conflict (domain, local_part) do nothing
      `,
      [domain, localPart, pubkey],
    )
    return (result.rowCount ?? 0) > 0
  }

  async deleteAddress(domain: string, localPart: string, createdBy?: string): Promise<boolean> {
    const result = await this.pool.query(
      `
        with deleted as (
          delete from addresses where domain = $1 and local_part = $2 and created_by = coalesce($3, created_by)
          returning domain, local_part
        )
        insert into deleted_addresses (domain, local_part)
        select domain, local_part from deleted
        on conflict (domain, local_part) do update set deleted_at = now()
      `,
      [domain, localPart, createdBy ?? null],
    )
    return (result.rowCount ?? 0) > 0
  }

  async listDeletedAddresses(domain: string): Promise<DeletedAddress[]> {
    const result = await this.pool.query<DeletedAddressRow>(
      'select domain, local_part, deleted_at from deleted_addresses where domain = $1 order by local_part asc',
      [domain],
    )
    return result.rows.map((row) => ({
      domain: row.domain,
      localPart: row.local_part,
      deletedAt: row.deleted_at.toISOString(),
    }))
  }

  async isDeletedAddress(domain: string, localPart: string): Promise<boolean> {
    const result = await this.pool.query('select 1 from deleted_addresses where domain = $1 and local_part = $2', [
      domain,
      localPart,
    ])
    return (result.rowCount ?? 0) > 0
  }

  async allowDeletedAddresses(domain: string, localPart?: string): Promise<number> {
    const result = await this.pool.query(
      'delete from deleted_addresses where domain = $1 and local_part = coalesce($2, local_part)',
      [domain, localPart ?? null],
    )
    return result.rowCount ?? 0
  }

  async countMail(domain: string, localPart: string, count: MailCount): Promise<void> {
    const column = COUNT_COLUMNS[count]
    await this.pool.query(`update addresses set ${column} = ${column} + 1 where domain = $1 and local_part = $2`, [
      domain,
      localPart,
    ])
  }

  async blockSender(domain: string, localPart: string, sender: string): Promise<void> {
    await this.pool.query(
      'insert into blocked_senders (domain, local_part, sender) values ($1, $2, $3) on conflict do nothing',
      [domain, localPart, sender],
    )
  }

  async unblockSender(domain: string, localPart: string, sender: string): Promise<boolean> {
    const result = await this.pool.query(
      'delete from blocked_senders where domain = $1 and local_part = $2 and sender = $3',
      [domain, localPart, sender],
    )
    return (result.rowCount ?? 0) > 0
  }

  async hasOutboundMessage(wrapId: string): Promise<boolean> {
    const result = await this.pool.query('select 1 from outbound_messages where wrap_id = $1', [wrapId])
    return (result.rowCount ?? 0) > 0
  }

  async addOutboundMessage(input: NewOutboundMessage): Promise<void> {
    await this.transaction(async (client) => {
      const result = await client.query(
        `
          insert into outbound_messages (wrap_id, bridge_pubkey, wrap, blob_sha256, sender_pubkey)
          values ($1, $2, $3, $4, $5)
          on conflict (wrap_id) do nothing
        `,
        [input.wrapId, input.bridgePubkey, JSON.stringify(input.wrap), input.blobSha256 ?? null, input.senderPubkey],
      )
      if (result.rowCount === 0) return

      await client.query('insert into outbound_recipients (wrap_id, address) select $1, unnest($2::text[])', [
        input.wrapId,
        input.recipients,
      ])
    })
  }

  async listDueOutboundMessages(
    limit: number,
    except: { wrapIds: string[]; senders: string[] } = { wrapIds: [], senders: [] },
  ): Promise<OutboundMessage[]> {
    const result = await this.pool.query<OutboundMessageRow>(
      `
        select m.wrap_id, m.bridge_pubkey, m.wrap, m.sender_pubkey, m.received_at,
               json_agg(json_build_object('address', r.address, 'attempts', r.attempts) order by r.address) as recipients
        from outbound_messages m
        join outbound_recipients r on r.wrap_id = m.wrap_id
        where r.status = 'pending' and r.next_attempt_at <= now() and m.wrap is not null
          and m.wrap_id <> all($2::text[])
          and (m.sender_pubkey is null or m.sender_pubkey <> all($3::text[]))
        group by m.wrap_id
        order by min(r.next_attempt_at)
        limit $1
      `,
      [limit, except.wrapIds, except.senders],
    )
    return result.rows.map((row) => ({
      wrapId: row.wrap_id,
      bridgePubkey: row.bridge_pubkey,
      wrap: row.wrap,
      senderPubkey: row.sender_pubkey,
      receivedAt: row.received_at.toISOString(),
      recipients: row.recipients,
    }))
  }

  async recordOutcomes(wrapId: string, outcomes: Map<string, RecipientOutcome>): Promise<void> {
    await this.transaction(async (client) => {
      for (const [address, outcome] of outcomes) {
        await client.query(
          `
            update outbound_recipients
            set status = $3, response = $4, attempts = attempts + 1,
                next_attempt_at = coalesce($5, next_attempt_at)
            where wrap_id = $1 and address = $2
          `,
          [
            wrapId,
            address,
            outcome.status,
            outcome.response,
            'nextAttemptAt' in outcome ? outcome.nextAttemptAt : null,
          ],
        )
      }
      await client.query(
        `
          update outbound_messages set wrap = null, sender_pubkey = null
          where wrap_id = $1
            and not exists (select 1 from outbound_recipients where wrap_id = $1 and status = 'pending')
        `,
        [wrapId],
      )
    })
  }

  async pruneOutboundMessages(before: Date): Promise<number> {
    const result = await this.pool.query(
      `
        delete from outbound_messages m
        where m.received_at < $1
          and not exists (select 1 from outbound_recipients r where r.wrap_id = m.wrap_id and r.status = 'pending')
      `,
      [before],
    )
    return result.rowCount ?? 0
  }

  async addBlob(sha256: string, data: Buffer, pinFor: string[]): Promise<void> {
    await this.transaction(async (client) => {
      await client.query('insert into blobs (sha256, data, size) values ($1, $2, $3) on conflict (sha256) do nothing', [
        sha256,
        data,
        data.length,
      ])
      await client.query(PIN_BLOB, [sha256, pinFor])
    })
  }

  async pinBlob(sha256: string, pinFor: string[]): Promise<void> {
    await this.pool.query(PIN_BLOB, [sha256, pinFor])
  }

  async findPin(sha256: string, pubkey: string): Promise<string | null> {
    const result = await this.pool.query<{ pinned_at: Date }>(
      'select pinned_at from blob_pins where sha256 = $1 and pubkey = $2',
      [sha256, pubkey],
    )
    return result.rows[0]?.pinned_at.toISOString() ?? null
  }

  async unpinBlob(sha256: string, pubkey: string): Promise<boolean> {
    return this.transaction(async (client) => {
      const removed = await client.query('delete from blob_pins where sha256 = $1 and pubkey = $2', [sha256, pubkey])
      if (!removed.rowCount) return false

      await client.query(
        `
          delete from blobs b
          where b.sha256 = $1
            and not exists (select 1 from blob_pins p where p.sha256 = b.sha256)
            and not exists (
              select 1 from outbound_messages m join outbound_recipients r on r.wrap_id = m.wrap_id
              where m.blob_sha256 = b.sha256 and r.status = 'pending'
            )
        `,
        [sha256],
      )
      return true
    })
  }

  async countBlobBytes(): Promise<number> {
    const result = await this.pool.query<{ bytes: string }>('select coalesce(sum(size), 0) as bytes from blobs')
    return Number(result.rows[0].bytes)
  }

  async findBlob(sha256: string): Promise<StoredBlob | null> {
    const result = await this.pool.query<BlobRow>('select sha256, data, uploaded_at from blobs where sha256 = $1', [
      sha256,
    ])
    const row = result.rows[0]
    return row ? { sha256: row.sha256, data: row.data, uploadedAt: row.uploaded_at.toISOString() } : null
  }

  async wakeBlobRecipients(sha256: string): Promise<number> {
    const result = await this.pool.query(
      `
        update outbound_recipients r set next_attempt_at = now()
        from outbound_messages m
        where m.wrap_id = r.wrap_id and m.blob_sha256 = $1 and r.status = 'pending'
      `,
      [sha256],
    )
    return result.rowCount ?? 0
  }

  async pruneBlobs(before: Date): Promise<number> {
    const result = await this.pool.query(
      `
        delete from blobs b
        where not exists (
            select 1 from outbound_messages m join outbound_recipients r on r.wrap_id = m.wrap_id
            where m.blob_sha256 = b.sha256 and r.status = 'pending'
          )
          and (b.uploaded_at < $1 or exists (select 1 from outbound_messages m where m.blob_sha256 = b.sha256))
      `,
      [before],
    )
    return result.rowCount ?? 0
  }

  async addAbuseReport(input: NewAbuseReport): Promise<void> {
    await this.pool.query(
      `
        insert into abuse_reports (domain, email_id, mail_from, header_from, subject, message)
        values ($1, $2, $3, $4, $5, $6)
        on conflict (domain, email_id) do nothing
      `,
      [input.domain, input.emailId, input.mailFrom, input.from, input.subject, input.message],
    )
  }

  async listAbuseReports(): Promise<AbuseReport[]> {
    const result = await this.pool.query<AbuseReportRow>(
      `select ${ABUSE_REPORT_COLUMNS} from abuse_reports order by received_at desc, id desc`,
    )
    return result.rows.map(toAbuseReport)
  }

  async findAbuseMessage(id: number): Promise<Buffer | null> {
    const result = await this.pool.query<{ message: Buffer }>('select message from abuse_reports where id = $1', [id])
    return result.rows[0]?.message ?? null
  }

  async deleteAbuseReport(id: number): Promise<boolean> {
    const result = await this.pool.query('delete from abuse_reports where id = $1', [id])
    return (result.rowCount ?? 0) > 0
  }

  async findOrCreateServerKey(generated: KeyPair): Promise<KeyPair> {
    await this.pool.query('insert into server_key (pubkey, private_key) values ($1, $2) on conflict (id) do nothing', [
      generated.pubkey,
      generated.privateKey,
    ])
    const result = await this.pool.query<{ pubkey: string; private_key: string }>(
      'select pubkey, private_key from server_key',
    )
    return { pubkey: result.rows[0].pubkey, privateKey: result.rows[0].private_key }
  }

  async close(): Promise<void> {
    await this.pool.end()
  }

  // The values of the assignments are numbered from $2.
  private async updateDomain(
    domain: string,
    assignments: string,
    values: unknown[],
    client: pg.Pool | pg.PoolClient = this.pool,
  ): Promise<Domain | null> {
    const result = await client.query<DomainRow>(
      `update domains set ${assignments} where domain = $1 returning ${DOMAIN_COLUMNS}`,
      [domain, ...values],
    )
    return result.rows[0] ? toDomain(result.rows[0]) : null
  }

  private async transaction<T>(run: (client: pg.PoolClient) => Promise<T>): Promise<T> {
    const client = await this.pool.connect()

    try {
      await client.query('begin')
      const result = await run(client)
      await client.query('commit')
      return result
    } catch (error) {
      await client.query('rollback')
      throw error
    } finally {
      client.release()
    }
  }
}

function toDomain(row: DomainRow): Domain {
  return {
    domain: row.domain,
    dkimSelector: row.dkim_selector,
    dkimPublicKey: row.dkim_public_key,
    dkimPrivateKey: row.dkim_private_key,
    bridgePubkey: row.bridge_pubkey,
    bridgePrivateKey: row.bridge_private_key,
    blossomServers: row.blossom_servers,
    nip05: row.nip05,
    shared: row.shared,
    creating: row.creating,
    sending: row.sending,
    catchAllPubkey: row.catch_all_pubkey,
    checks: row.checks,
    checkedAt: row.checked_at?.toISOString() ?? null,
    createdAt: row.created_at.toISOString(),
  }
}

function toMember(row: MemberRow): Member {
  return { pubkey: row.pubkey, invitedBy: row.invited_by, joinedAt: row.joined_at.toISOString() }
}

function toBlockedKey(row: BlockedKeyRow): BlockedKey {
  return { pubkey: row.pubkey, blockedAt: row.blocked_at.toISOString() }
}

function toAbuseReport(row: AbuseReportRow): AbuseReport {
  return {
    id: row.id,
    domain: row.domain,
    mailFrom: row.mail_from,
    from: row.header_from,
    subject: row.subject,
    size: row.size,
    receivedAt: row.received_at.toISOString(),
  }
}

function toAddress(row: AddressRow): Address {
  return {
    domain: row.domain,
    localPart: row.local_part,
    pubkeys: row.pubkeys,
    createdBy: row.created_by,
    private: row.private,
    enabled: row.enabled,
    receivedCount: row.received_count,
    blockedCount: row.blocked_count,
    sentCount: row.sent_count,
    blockedSenders: row.blocked_senders,
    createdAt: row.created_at.toISOString(),
  }
}
