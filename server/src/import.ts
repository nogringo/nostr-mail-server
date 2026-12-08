import { text } from 'node:stream/consumers'
import pg from 'pg'
import { isReservedLocalPart, normalizeDotAtom } from './address.js'
import { loadConfig } from './config.js'

// What another server knows of a domain, as deploy/nmail-api-export.sql writes it.
export interface ImportedAccounts {
  addresses: { localPart: string; pubkey: string; private: boolean; createdAt: string }[]
  // The keys that send mail.
  members: string[]
  // The keys kept from sending and receiving.
  disabledKeys: string[]
}

export interface ImportReport {
  addresses: number
  members: number
  blockedKeys: number
  // The addresses left out: names this server reserves, deleted here, or held by another key here.
  reserved: string[]
  deleted: string[]
  taken: string[]
}

// Adds what is missing and changes nothing else, so it can run again to catch up. Each address is managed by its key,
// as if created here. The first admin brings the members in.
export async function importAccounts(
  client: pg.ClientBase,
  domain: string,
  accounts: ImportedAccounts,
  admins: string[],
): Promise<ImportReport> {
  if (!admins.length) throw new Error('ADMIN_PUBKEYS is empty: the members need an admin to bring them in')
  const connected = await client.query('select 1 from domains where domain = $1', [domain])
  if (!connected.rowCount) throw new Error(`${domain} is not connected: add it on the admin page first`)

  const report: ImportReport = { addresses: 0, members: 0, blockedKeys: 0, reserved: [], deleted: [], taken: [] }
  for (const { localPart, pubkey, private: isPrivate, createdAt } of accounts.addresses) {
    if (normalizeDotAtom(localPart) !== localPart || isReservedLocalPart(localPart)) {
      report.reserved.push(localPart)
      continue
    }
    const deleted = await client.query('select 1 from deleted_addresses where domain = $1 and local_part = $2', [
      domain,
      localPart,
    ])
    if (deleted.rowCount) {
      report.deleted.push(localPart)
      continue
    }

    const created = await client.query(
      `
        insert into addresses (domain, local_part, pubkeys, created_by, private, enabled, created_at)
        values ($1, $2, array[$3::text], $3, $4, $5, $6)
        on conflict (domain, local_part) do nothing
      `,
      [domain, localPart, pubkey, isPrivate, !accounts.disabledKeys.includes(pubkey), createdAt],
    )
    if (created.rowCount) {
      report.addresses++
      continue
    }
    const held = await client.query(
      'select 1 from addresses where domain = $1 and local_part = $2 and $3 = any(pubkeys)',
      [domain, localPart, pubkey],
    )
    if (!held.rowCount) report.taken.push(localPart)
  }

  for (const pubkey of accounts.members.filter((key) => !admins.includes(key))) {
    await client.query('delete from membership_requests where pubkey = $1', [pubkey])
    const added = await client.query(
      'insert into members (pubkey, invited_by) values ($1, $2) on conflict (pubkey) do nothing',
      [pubkey, admins[0]],
    )
    report.members += added.rowCount ?? 0
  }
  for (const pubkey of accounts.disabledKeys.filter((key) => !admins.includes(key))) {
    const blocked = await client.query(
      'insert into blocked_keys (pubkey) values ($1) on conflict (pubkey) do nothing',
      [pubkey],
    )
    report.blockedKeys += blocked.rowCount ?? 0
  }
  return report
}

if (import.meta.main) {
  const [domain, option] = process.argv.slice(2)
  if (!domain || (option && option !== '--apply')) {
    console.error('Usage: node dist/import.js <domain> [--apply] < accounts.json')
    process.exit(2)
  }

  const { databaseUrl, adminPubkeys } = loadConfig()
  const accounts: ImportedAccounts = JSON.parse(await text(process.stdin))
  const client = new pg.Client({ connectionString: databaseUrl })
  await client.connect()
  try {
    await client.query('begin')
    const report = await importAccounts(client, domain, accounts, adminPubkeys)
    await client.query(option ? 'commit' : 'rollback')
    console.log(JSON.stringify(report, null, 2))
    console.log(option ? 'Imported.' : 'Nothing was changed: run it again with --apply to import.')
  } finally {
    await client.end()
  }
}
