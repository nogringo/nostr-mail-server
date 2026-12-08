import { useState } from 'react'
import { useLocale, useMessages } from '../i18n'
import type { MembershipRequest, RequestList } from '../lib/api'
import { describeError } from '../lib/errors'
import { npubOf, timeAgo } from '../lib/format'
import { Button, CopyButton, ErrorText } from './ui'

interface Props {
  // Null until it is loaded.
  list: RequestList | null
  error: string | null
  onAccept: (pubkey: string) => Promise<void>
  onRefuse: (pubkey: string) => Promise<void>
}

export default function Requests({ list, error, onAccept, onRefuse }: Props) {
  const t = useMessages()

  return (
    <>
      <p className="max-w-xl text-muted text-sm">{t.requests.note}</p>
      <ErrorText>{error}</ErrorText>
      {!list && !error && <p className="mt-3 text-sm">{t.common.loading}</p>}
      {list?.total === 0 && <p className="mt-3 text-sm">{t.requests.empty}</p>}
      <ul className="mt-3 divide-y divide-rule rounded-lg border border-rule bg-surface empty:hidden">
        {list?.requests.map((request) => (
          <RequestRow
            key={request.pubkey}
            request={request}
            onAccept={() => onAccept(request.pubkey)}
            onRefuse={() => onRefuse(request.pubkey)}
          />
        ))}
      </ul>
      {list && list.total > list.requests.length && (
        <p className="mt-3 text-muted text-sm">{t.requests.more(list.total - list.requests.length)}</p>
      )}
    </>
  )
}

interface RowProps {
  request: MembershipRequest
  onAccept: () => Promise<void>
  onRefuse: () => Promise<void>
}

function RequestRow({ request, onAccept, onRefuse }: RowProps) {
  const t = useMessages()
  const locale = useLocale()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const npub = npubOf(request.pubkey)

  // The row goes away once answered.
  async function answer(send: () => Promise<void>) {
    setBusy(true)
    setError(null)
    try {
      await send()
    } catch (failure) {
      setError(describeError(failure, t.errors))
      setBusy(false)
    }
  }

  return (
    <li className="px-4 py-3">
      <div className="flex items-start justify-between gap-3">
        <p className="min-w-0 break-all font-mono text-sm leading-6">{npub}</p>
        <CopyButton text={npub} label={npub} />
      </div>
      {request.message === null ? (
        <p className="mt-1 break-words text-muted">{t.requests.tried(request.triedFrom ?? '')}</p>
      ) : (
        <p className="mt-1 whitespace-pre-wrap break-words">{request.message}</p>
      )}
      <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-muted text-sm">
        {request.followers !== null && <span>{t.requests.followers(request.followers)}</span>}
        <span>
          {request.addressSince ? t.requests.addressSince(timeAgo(request.addressSince, locale)) : t.requests.noAddress}
        </span>
        <span>
          {(request.message === null ? t.requests.triedWhen : t.requests.asked)(timeAgo(request.requestedAt, locale))}
        </span>
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
        <Button
          variant="quiet"
          onClick={() => answer(onAccept)}
          disabled={busy}
          aria-label={t.requests.acceptLabel(npub)}
        >
          {t.requests.accept}
        </Button>
        <Button
          variant="quiet"
          onClick={() => answer(onRefuse)}
          disabled={busy}
          aria-label={t.requests.refuseLabel(npub)}
        >
          {t.requests.refuse}
        </Button>
        <ErrorText>{error}</ErrorText>
      </div>
    </li>
  )
}
