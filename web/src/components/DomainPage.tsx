import { type ReactNode, useEffect, useMemo, useState } from 'react'
import { localize, useLocale, useMessages } from '../i18n'
import {
  type Api,
  ApiError,
  type Creating,
  createApi,
  type DnsRecord,
  type Domain,
  type RecordId,
  type Sending,
  type SharedWith,
} from '../lib/api'
import { domainStatus } from '../lib/domain'
import { describeError } from '../lib/errors'
import { timeAgo } from '../lib/format'
import type { Signer } from '../lib/signer'
import Addresses from './Addresses'
import CatchAll from './CatchAll'
import DomainKey from './DomainKey'
import Nip05Group from './Nip05Group'
import RecordRow from './RecordRow'
import { type TabLink, Tabs, useHash } from './Tabs'
import { BackLink, Button, Confirmation, ErrorText, TONES } from './ui'

type Tab = 'addresses' | 'dns' | 'settings'

const TABS: Tab[] = ['addresses', 'dns', 'settings']

const AUDIENCES: (SharedWith | null)[] = [null, 'allowlist', 'everyone']

const CREATORS: Creating[] = ['users', 'admins']

const SENDERS: Sending[] = ['members', 'admins']

const RECEIVE: RecordId[] = ['mx']
const SEND: RecordId[] = ['spf', 'dkim', 'dmarc']

export default function DomainPage({ signer }: { signer: Signer }) {
  const t = useMessages()
  const locale = useLocale()
  const api = useMemo(() => createApi(signer), [signer])
  const [name] = useState(() => new URLSearchParams(window.location.search).get('name') ?? '')
  const [domain, setDomain] = useState<Domain | null>(null)
  const [missing, setMissing] = useState(!name)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!name) return
    api.getDomain(name).then(setDomain, (failure) => {
      if (failure instanceof ApiError && failure.code === 'domain_not_found') setMissing(true)
      else setError(describeError(failure, t.errors))
    })
  }, [api, name, t])

  return (
    <div className="pt-10 sm:pt-16">
      <BackLink href={localize('/admin', locale)}>{t.app.admin}</BackLink>
      {missing && <p className="mt-6">{t.domainPage.missing}</p>}
      {error && (
        <div className="mt-6">
          <ErrorText>{error}</ErrorText>
        </div>
      )}
      {!domain && !missing && !error && <p className="mt-6 text-sm">{t.common.loading}</p>}
      {domain && <DomainView initial={domain} api={api} ownPubkey={signer.pubkey} />}
    </div>
  )
}

function DomainView({ initial, api, ownPubkey }: { initial: Domain; api: Api; ownPubkey: string }) {
  const t = useMessages()
  const locale = useLocale()
  const [domain, setDomain] = useState(initial)
  // Picked once, so that a check of the DNS does not switch tabs under the user.
  const [opening] = useState<Tab>(() => (domainStatus(initial, t.domainStatus).tone === 'ok' ? 'addresses' : 'dns'))
  const hash = useHash()
  const tabs: TabLink<Tab>[] = TABS.map((id) => ({ id, label: t.domainPage.tabs[id] }))
  const tab = tabs.find(({ id }) => id === hash)?.id ?? opening
  const status = domainStatus(domain, t.domainStatus)

  useEffect(() => {
    document.title = t.domainPage.documentTitle(domain.domain)
  }, [domain.domain, t])

  const panels: Record<Tab, ReactNode> = {
    addresses: (
      <div className="space-y-10">
        <Addresses domain={domain.domain} shared={domain.shared} api={api} ownPubkey={ownPubkey} />
        <CatchAll
          key={domain.catchAllPubkey ?? 'off'}
          domain={domain}
          api={api}
          ownPubkey={ownPubkey}
          onChange={setDomain}
        />
        <SharedChoice domain={domain} api={api} onChange={setDomain} />
        <CreatingChoice domain={domain} api={api} onChange={setDomain} />
        <SendingChoice domain={domain} api={api} onChange={setDomain} />
      </div>
    ),
    dns: <DnsPanel domain={domain} api={api} onChange={setDomain} />,
    settings: <SettingsPanel domain={domain} api={api} onChange={setDomain} />,
  }

  return (
    <>
      <h1 className="mt-3 break-all font-semibold text-3xl tracking-tight">{domain.domain}</h1>
      <p className="mt-1 text-sm">
        <span className={TONES[status.tone]}>{status.text}</span>
        {domain.checkedAt && (
          <span className="text-muted">, {t.common.checked(timeAgo(domain.checkedAt, locale))}</span>
        )}
      </p>

      <Tabs label={t.domainPage.sections(domain.domain)} tabs={tabs} current={tab} />
      {tabs.map(({ id, label }) => (
        <section key={id} aria-label={label} hidden={id !== tab} className="mt-8">
          {panels[id]}
        </section>
      ))}
    </>
  )
}

function DnsPanel({ domain, api, onChange }: { domain: Domain; api: Api; onChange: (domain: Domain) => void }) {
  const t = useMessages()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const done = domainStatus(domain, t.domainStatus).tone === 'ok'

  async function check() {
    setBusy(true)
    setError(null)
    try {
      onChange(await api.checkDomain(domain.domain))
    } catch (failure) {
      setError(describeError(failure, t.errors))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-8">
      <RecordGroup
        title={t.domainPage.receive.title}
        note={t.domainPage.receive.note}
        records={pick(domain, RECEIVE)}
      />
      <Nip05Group domain={domain} api={api} onChange={onChange} />
      <RecordGroup title={t.domainPage.send.title} note={t.domainPage.send.note} records={pick(domain, SEND)} />
      <div className="flex flex-wrap items-center gap-4">
        <Button variant={done ? 'secondary' : 'primary'} onClick={check} disabled={busy}>
          {busy ? t.domainPage.checking : t.domainPage.check}
        </Button>
        <ErrorText>{error}</ErrorText>
      </div>
    </div>
  )
}

interface ChoiceProps<T> {
  name: string
  title: string
  note: string
  options: { value: T; label: string }[]
  current: T
  disabled?: boolean
  onChoose: (value: T) => Promise<void>
}

// Shows the option picked while the server takes it.
function Choice<T>({ name, title, note, options, current, disabled = false, onChoose }: ChoiceProps<T>) {
  const t = useMessages()
  const [pending, setPending] = useState<{ value: T } | null>(null)
  const [error, setError] = useState<string | null>(null)
  const picked = pending ? pending.value : current

  async function choose(value: T) {
    setPending({ value })
    setError(null)
    try {
      await onChoose(value)
    } catch (failure) {
      setError(describeError(failure, t.errors))
    } finally {
      setPending(null)
    }
  }

  return (
    <fieldset disabled={pending !== null || disabled}>
      <legend>
        <h2 className="font-medium">{title}</h2>
      </legend>
      <p className="mt-1 max-w-xl text-muted text-sm">{note}</p>
      <div className="mt-3 space-y-1.5 text-sm">
        {options.map(({ value, label }) => (
          <label
            key={label}
            className="flex w-fit cursor-pointer items-center gap-2 has-disabled:cursor-default pointer-coarse:py-3"
          >
            <input
              type="radio"
              name={name}
              checked={picked === value}
              onChange={() => choose(value)}
              className="accent-accent"
            />
            {label}
          </label>
        ))}
      </div>
      <ErrorText>{error}</ErrorText>
    </fieldset>
  )
}

// A domain is shared or catch-all, never both.
function SharedChoice({ domain, api, onChange }: { domain: Domain; api: Api; onChange: (domain: Domain) => void }) {
  const t = useMessages().domainPage.shared
  const blocked = domain.catchAllPubkey !== null

  return (
    <Choice
      name="shared"
      title={t.title}
      note={blocked ? `${t.note} ${t.blocked}` : t.note}
      options={AUDIENCES.map((value) => ({ value, label: t.audiences[value ?? 'admins'] }))}
      current={domain.shared}
      disabled={blocked}
      onChoose={async (shared) => onChange(await api.setShared(domain.domain, shared))}
    />
  )
}

function CreatingChoice({ domain, api, onChange }: { domain: Domain; api: Api; onChange: (domain: Domain) => void }) {
  const t = useMessages().domainPage.creating

  return (
    <Choice
      name="creating"
      title={t.title}
      note={t.note}
      options={CREATORS.map((value) => ({ value, label: t.creators[value] }))}
      current={domain.creating}
      onChoose={async (creating) => onChange(await api.setCreating(domain.domain, creating))}
    />
  )
}

function SendingChoice({ domain, api, onChange }: { domain: Domain; api: Api; onChange: (domain: Domain) => void }) {
  const t = useMessages().domainPage.sending

  return (
    <Choice
      name="sending"
      title={t.title}
      note={t.note}
      options={SENDERS.map((value) => ({ value, label: t.senders[value] }))}
      current={domain.sending}
      onChoose={async (sending) => onChange(await api.setSending(domain.domain, sending))}
    />
  )
}

function SettingsPanel({ domain, api, onChange }: { domain: Domain; api: Api; onChange: (domain: Domain) => void }) {
  const t = useMessages()
  const locale = useLocale()
  const [confirming, setConfirming] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function remove() {
    setBusy(true)
    setError(null)
    try {
      await api.removeDomain(domain.domain)
      window.location.assign(localize('/admin', locale))
    } catch (failure) {
      setError(describeError(failure, t.errors))
      setBusy(false)
    }
  }

  return (
    <div className="space-y-10">
      {/* Keyed by the key, so that a revealed nsec goes with the key it belongs to. */}
      <DomainKey key={domain.bridgePubkey} domain={domain} api={api} onChange={onChange} />
      <div>
        <h2 className="font-medium">{t.domainPage.remove.title}</h2>
        <p className="mt-1 max-w-xl text-muted text-sm">{t.domainPage.remove.effect(domain.domain)}</p>
        <div className="mt-4 flex flex-wrap items-center gap-4 text-sm">
          {confirming ? (
            <Confirmation
              question={t.domainPage.remove.confirm(domain.domain)}
              action={t.common.remove}
              acting={t.common.removing}
              busy={busy}
              onConfirm={remove}
              onCancel={() => setConfirming(false)}
            />
          ) : (
            <Button variant="secondary" onClick={() => setConfirming(true)}>
              {t.domainPage.remove.button}
            </Button>
          )}
          <ErrorText>{error}</ErrorText>
        </div>
      </div>
    </div>
  )
}

function RecordGroup({ title, note, records }: { title: string; note: string; records: DnsRecord[] }) {
  return (
    <div>
      <h2 className="font-medium">{title}</h2>
      <p className="mt-1 text-muted text-sm">{note}</p>
      <ul className="mt-3 divide-y divide-rule rounded-lg border border-rule bg-surface">
        {records.map((record) => (
          <RecordRow key={record.id} record={record} />
        ))}
      </ul>
    </div>
  )
}

function pick(domain: Domain, ids: RecordId[]): DnsRecord[] {
  return domain.records.filter((record) => ids.includes(record.id))
}
