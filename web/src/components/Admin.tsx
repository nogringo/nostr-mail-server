import { type ReactNode, useEffect, useMemo, useState } from 'react'
import { localize, useLocale, useMessages } from '../i18n'
import { rememberAdmin } from '../lib/admins'
import {
  type AdminDomain,
  type AdminOverview,
  type Api,
  ApiError,
  type BlockedKey,
  createApi,
  type RequestList,
  type ServerRecord,
  type SettingsChanges,
} from '../lib/api'
import { domainHref, domainStatus } from '../lib/domain'
import { describeError } from '../lib/errors'
import { timeAgo } from '../lib/format'
import type { Signer } from '../lib/signer'
import AbuseReportRow from './AbuseReportRow'
import BlockedKeys from './BlockedKeys'
import Members from './Members'
import QuotaSettings from './QuotaSettings'
import RecordRow from './RecordRow'
import Requests from './Requests'
import ServiceSettings from './ServiceSettings'
import { type TabLink, Tabs, useHash } from './Tabs'
import { Button, ButtonLink, ErrorText, TONES } from './ui'

type Tab = 'domains' | 'requests' | 'members' | 'blocked' | 'quotas' | 'abuse' | 'server' | 'settings'

export default function Admin({ signer }: { signer: Signer }) {
  const t = useMessages()
  const api = useMemo(() => createApi(signer), [signer])
  const [overview, setOverview] = useState<AdminOverview | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    api.adminOverview().then(
      (loaded) => {
        rememberAdmin(signer.pubkey, true)
        setOverview(loaded)
      },
      (failure) => {
        if (failure instanceof ApiError && failure.code === 'not_admin') rememberAdmin(signer.pubkey, false)
        setError(describeError(failure, t.errors))
      },
    )
  }, [api, signer.pubkey, t])

  return (
    <div className="pt-10 sm:pt-16">
      <ErrorText>{error}</ErrorText>
      {!overview && !error && <p className="text-sm">{t.common.loading}</p>}
      {overview && <Overview initial={overview} api={api} />}
    </div>
  )
}

function Overview({ initial, api }: { initial: AdminOverview; api: Api }) {
  const t = useMessages()
  const locale = useLocale()
  const [overview, setOverview] = useState(initial)
  // Picked once, like the tab of a domain's page.
  const [opening] = useState<Tab>(() => (problemsIn(initial.serverRecords) > 0 ? 'server' : 'domains'))
  const hash = useHash()
  // Loaded apart, as the server asks the relays who follows each key.
  const [requests, setRequests] = useState<RequestList | null>(null)
  const [requestsError, setRequestsError] = useState<string | null>(null)

  useEffect(() => {
    api.listRequests().then(setRequests, (failure) => setRequestsError(describeError(failure, t.errors)))
  }, [api, t])

  async function block(key: string) {
    showBlocked([await api.blockKey(key)])
  }

  async function blockBranch(pubkey: string) {
    showBlocked(await api.blockBranch(pubkey))
  }

  function showBlocked(added: BlockedKey[]) {
    const pubkeys = new Set(added.map(({ pubkey }) => pubkey))
    setOverview((current) => ({
      ...current,
      blockedKeys: [...current.blockedKeys.filter(({ pubkey }) => !pubkeys.has(pubkey)), ...added],
    }))
  }

  async function addMember(key: string) {
    const member = await api.addMember(key)
    setOverview((current) => ({ ...current, members: [...current.members, { ...member, broughtIn: 0 }] }))
    dropRequest(member.pubkey)
  }

  async function refuseRequest(pubkey: string) {
    await api.refuseRequest(pubkey)
    dropRequest(pubkey)
  }

  function dropRequest(pubkey: string) {
    setRequests((list) => {
      if (!list?.requests.some((request) => request.pubkey === pubkey)) return list
      return { requests: list.requests.filter((request) => request.pubkey !== pubkey), total: list.total - 1 }
    })
  }

  async function unblock(pubkey: string) {
    await api.unblockKey(pubkey)
    setOverview((current) => ({
      ...current,
      blockedKeys: current.blockedKeys.filter((other) => other.pubkey !== pubkey),
    }))
  }

  async function deleteReport(id: number) {
    await api.deleteAbuseReport(id)
    setOverview((current) => ({
      ...current,
      abuseReports: current.abuseReports.filter((other) => other.id !== id),
    }))
  }

  async function changeSettings(changes: SettingsChanges) {
    const saved = await api.updateSettings(changes)
    setOverview((current) => ({ ...current, settings: saved }))
  }

  async function checkServer() {
    const { serverRecords } = await api.adminOverview()
    setOverview((current) => ({ ...current, serverRecords }))
  }

  const { domains, members, blockedKeys, settings, abuseReports, serverRecords } = overview
  const sending = domains.filter((domain) => domainStatus(domain, t.domainStatus).tone === 'ok').length
  const addresses = domains.reduce((total, domain) => total + domain.addressCount, 0)
  const problems = problemsIn(serverRecords)

  const tabs: TabLink<Tab>[] = [
    { id: 'domains', label: t.admin.tabs.domains },
    { id: 'requests', label: t.admin.tabs.requests, count: requests?.total },
    { id: 'members', label: t.admin.tabs.members, count: members.length },
    { id: 'blocked', label: t.admin.tabs.blocked, count: blockedKeys.length },
    { id: 'quotas', label: t.admin.tabs.quotas },
    { id: 'abuse', label: t.admin.tabs.abuse, count: abuseReports.length },
    { id: 'server', label: t.admin.tabs.server, count: problems, tone: 'bad', countLabel: t.admin.toFix(problems) },
    { id: 'settings', label: t.admin.tabs.settings },
  ]
  const tab = tabs.find(({ id }) => id === hash)?.id ?? opening

  const panels: Record<Tab, ReactNode> = {
    domains: (
      <>
        {domains.length > 0 && (
          <ul className="mb-6 divide-y divide-rule overflow-hidden rounded-lg border border-rule bg-surface">
            {domains.map((domain) => (
              <DomainRow key={domain.domain} domain={domain} />
            ))}
          </ul>
        )}
        <ButtonLink variant={domains.length ? 'secondary' : 'primary'} href={localize('/connect', locale)}>
          {t.connect.title}
        </ButtonLink>
      </>
    ),
    requests: <Requests list={requests} error={requestsError} onAccept={addMember} onRefuse={refuseRequest} />,
    members: (
      <Members
        members={members}
        blockedKeys={blockedKeys}
        onAdd={addMember}
        onBlock={block}
        onBlockBranch={blockBranch}
      />
    ),
    blocked: <BlockedKeys blockedKeys={blockedKeys} onBlock={block} onUnblock={unblock} />,
    quotas: (
      <QuotaSettings
        key={JSON.stringify(settings.quotas)}
        quotas={settings.quotas}
        onSave={(quotas) => changeSettings({ quotas })}
      />
    ),
    abuse: (
      <>
        <p className="text-muted text-sm">{t.admin.abuseNote}</p>
        {abuseReports.length === 0 ? (
          <p className="mt-3 text-sm">{t.common.noReport}</p>
        ) : (
          <ul className="mt-3 divide-y divide-rule rounded-lg border border-rule bg-surface">
            {abuseReports.map((report) => (
              <AbuseReportRow
                key={report.id}
                report={report}
                load={() => api.abuseMessage(report.id)}
                onDelete={() => deleteReport(report.id)}
              />
            ))}
          </ul>
        )}
      </>
    ),
    server: <ServerDns records={serverRecords} onCheck={checkServer} />,
    settings: <ServiceSettings settings={settings} onSave={changeSettings} />,
  }

  return (
    <>
      <h1 className="break-all font-semibold text-3xl tracking-tight">{window.location.hostname}</h1>
      <p className="mt-2 text-muted">
        {domains.length ? t.admin.summary(domains.length, sending, addresses) : t.admin.noDomain}
      </p>
      <Tabs label={t.admin.sections} tabs={tabs} current={tab} />
      {tabs.map(({ id, label }) => (
        <section key={id} aria-label={label} hidden={id !== tab} className="mt-8">
          {panels[id]}
        </section>
      ))}
    </>
  )
}

function ServerDns({ records, onCheck }: { records: ServerRecord[]; onCheck: () => Promise<void> }) {
  const t = useMessages()
  const problems = problemsIn(records)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function check() {
    setBusy(true)
    setError(null)
    try {
      await onCheck()
    } catch (failure) {
      setError(describeError(failure, t.errors))
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <p className={`text-sm ${problems ? 'text-bad' : 'text-ok'}`}>
        {problems ? t.admin.toFix(problems) : t.admin.allFound}
      </p>
      <ul className="mt-3 divide-y divide-rule rounded-lg border border-rule bg-surface">
        {records.map((record) => (
          <RecordRow key={record.id} record={record} hint={t.admin.serverHints[record.id]} />
        ))}
      </ul>
      <div className="mt-4 flex flex-wrap items-center gap-4">
        <Button variant={problems ? 'primary' : 'secondary'} onClick={check} disabled={busy}>
          {busy ? t.domainPage.checking : t.domainPage.check}
        </Button>
        <ErrorText>{error}</ErrorText>
      </div>
    </>
  )
}

function problemsIn(records: ServerRecord[]): number {
  return records.filter((record) => record.check.status !== 'ok').length
}

function DomainRow({ domain }: { domain: AdminDomain }) {
  const t = useMessages()
  const locale = useLocale()
  const status = domainStatus(domain, t.domainStatus)

  return (
    <li>
      <a
        href={domainHref(domain.domain, locale)}
        className="block px-4 py-4 hover:bg-paper focus-visible:-outline-offset-2"
      >
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <p className="break-all font-medium">{domain.domain}</p>
          <p className={`text-sm ${TONES[status.tone]}`}>{status.text}</p>
        </div>
        <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-muted text-sm">
          <span>{t.admin.namedAddresses(domain.addressCount)}</span>
          {domain.shared && <span>{t.admin.sharedWith[domain.shared]}</span>}
          {domain.catchAllPubkey && <span>{t.catchAll.title.toLowerCase()}</span>}
          {domain.checkedAt && <span>{t.common.checked(timeAgo(domain.checkedAt, locale))}</span>}
        </div>
      </a>
    </li>
  )
}
