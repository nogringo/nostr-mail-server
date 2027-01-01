import { useEffect, useMemo, useState } from 'react'
import { useMessages } from '../i18n'
import { rememberAdmin } from '../lib/admins'
import { type Account, createApi, type QuotaName, type Quotas } from '../lib/api'
import { openDomains } from '../lib/domain'
import { describeError } from '../lib/errors'
import { npubOf } from '../lib/format'
import type { Signer } from '../lib/signer'
import Invitations from './Invitations'
import JoinRequest from './JoinRequest'
import NpubNotice from './NpubNotice'
import { ErrorText } from './ui'
import YourAddresses from './YourAddresses'

// What creating addresses and sending mail are limited to.
const LISTED_QUOTAS = [
  'addressesPerHour',
  'recipientsPerDay',
  'addressesPerIpPerHour',
  'recipientsPerIpPerHour',
] as const satisfies QuotaName[]

export default function Dashboard({ signer }: { signer: Signer }) {
  const t = useMessages()
  const api = useMemo(() => createApi(signer), [signer])
  const [account, setAccount] = useState<Account | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    api.account().then(
      (loaded) => {
        rememberAdmin(signer.pubkey, loaded.admin)
        setAccount(loaded)
      },
      (failure) => setError(describeError(failure, t.errors)),
    )
  }, [api, signer.pubkey, t])

  const hasNone =
    account && !account.sharedDomains.length && !account.addresses.length && !account.givenAddresses.length
  // Being a member changes nothing for the addresses an admin gave the key, which send, nor on a domain that only receives.
  const sendsAsMember =
    account &&
    [...account.sharedDomains, ...account.addresses.map(({ domain }) => domain)].some(
      (domain) => !account.receiveOnlyDomains.includes(domain),
    )
  const onlyReceives = account && !account.sends && !account.blocked && (sendsAsMember || account.request !== null)

  return (
    <div className="pt-10 sm:pt-16">
      <h1 className="font-semibold text-3xl tracking-tight">{t.common.yourAddresses}</h1>
      {account && openDomains(account).length > 0 && <p className="mt-2 max-w-xl text-muted">{t.dashboard.intro}</p>}
      {error && (
        <div className="mt-6">
          <ErrorText>{error}</ErrorText>
        </div>
      )}
      {!account && !error && <p className="mt-6 text-sm">{t.common.loading}</p>}
      {hasNone && (
        <div className="mt-6">
          {account.admin ? (
            <p className="max-w-xl text-muted">{t.dashboard.adminEmpty}</p>
          ) : (
            <NpubNotice pubkey={signer.pubkey} title={t.privateServer.title} text={t.privateServer.text} />
          )}
        </div>
      )}
      {account?.blocked && <p className="mt-6 max-w-xl text-bad text-sm">{t.dashboard.blocked}</p>}
      {onlyReceives && (
        <div className="mt-6">
          <JoinRequest
            api={api}
            pubkey={signer.pubkey}
            request={account.request}
            open={account.quotas.requestsPerIpPerHour !== 0}
          />
        </div>
      )}
      {account && !hasNone && <YourAddresses api={api} account={account} npub={npubOf(signer.pubkey)} />}
      {account?.membership && !account.blocked && (
        <Invitations api={api} membership={account.membership} limit={account.quotas.invitations} />
      )}
      {account && <QuotaList quotas={account.quotas} />}
    </div>
  )
}

// Only the quotas with a limit.
function QuotaList({ quotas }: { quotas: Quotas }) {
  const t = useMessages().dashboard.quotas
  const lines = LISTED_QUOTAS.flatMap((name) => {
    const limit = quotas[name]
    return limit === null ? [] : [t[name](limit)]
  })
  if (!lines.length) return null

  return (
    <section aria-labelledby="quotas" className="mt-14">
      <h2 id="quotas" className="font-semibold text-xl tracking-tight">
        {t.title}
      </h2>
      <ul className="mt-3 space-y-1 text-sm">
        {lines.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
    </section>
  )
}
