import { useEffect, useMemo, useState } from 'react'
import { useMessages } from '../i18n'
import { rememberAdmin } from '../lib/admins'
import { type Account, createApi, QUOTA_NAMES, type Quotas } from '../lib/api'
import { describeError } from '../lib/errors'
import { npubOf } from '../lib/format'
import type { Signer } from '../lib/signer'
import PrivateServer from './PrivateServer'
import { ErrorText } from './ui'
import YourAddresses from './YourAddresses'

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

  return (
    <div className="pt-10 sm:pt-16">
      <h1 className="font-semibold text-3xl tracking-tight">{t.common.yourAddresses}</h1>
      {account && account.sharedDomains.length > 0 && <p className="mt-2 max-w-xl text-muted">{t.dashboard.intro}</p>}
      {error && (
        <div className="mt-6">
          <ErrorText>{error}</ErrorText>
        </div>
      )}
      {hasNone && (
        <div className="mt-6">
          {account.admin ? (
            <p className="max-w-xl text-muted">{t.dashboard.adminEmpty}</p>
          ) : (
            <PrivateServer pubkey={signer.pubkey} />
          )}
        </div>
      )}
      {account && !hasNone && <YourAddresses api={api} account={account} npub={npubOf(signer.pubkey)} />}
      {account && <QuotaList quotas={account.quotas} />}
    </div>
  )
}

// Only the quotas with a limit.
function QuotaList({ quotas }: { quotas: Quotas }) {
  const t = useMessages().dashboard.quotas
  const lines = QUOTA_NAMES.flatMap((name) => {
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
