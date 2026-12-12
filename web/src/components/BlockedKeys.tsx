import { useState } from 'react'
import { useLocale, useMessages } from '../i18n'
import type { BlockedKey } from '../lib/api'
import { describeError } from '../lib/errors'
import { npubOf, timeAgo } from '../lib/format'
import KeyForm from './KeyForm'
import KeySearch, { useKeySearch } from './KeySearch'
import { CopyButton, ErrorText } from './ui'

interface Props {
  blockedKeys: BlockedKey[]
  onBlock: (key: string) => Promise<void>
  onUnblock: (pubkey: string) => Promise<void>
}

export default function BlockedKeys({ blockedKeys, onBlock, onUnblock }: Props) {
  const t = useMessages()
  const search = useKeySearch(blockedKeys.toReversed())

  return (
    <>
      <p className="max-w-xl text-muted text-sm">{t.blockedKeys.note}</p>
      <KeyForm
        id="block-key"
        label={t.blockedKeys.newKey}
        submit={t.blockedKeys.submit}
        submitting={t.addresses.blocking}
        onSubmit={onBlock}
      />
      <div className="mt-6 space-y-3">
        {search.searchable && <KeySearch id="blocked-search" query={search.query} onChange={search.setQuery} />}
        {blockedKeys.length === 0 && <p className="text-sm">{t.blockedKeys.empty}</p>}
        {blockedKeys.length > 0 && search.shown.length === 0 && <p className="text-sm">{t.keySearch.notFound}</p>}
        {search.shown.length > 0 && (
          <ul className="divide-y divide-rule rounded-lg border border-rule bg-surface">
            {search.shown.map((blockedKey) => (
              <BlockedKeyRow key={blockedKey.pubkey} blockedKey={blockedKey} onUnblock={onUnblock} />
            ))}
          </ul>
        )}
        {search.hidden > 0 && <p className="text-muted text-sm">{t.keySearch.more(search.hidden)}</p>}
      </div>
    </>
  )
}

function BlockedKeyRow({
  blockedKey,
  onUnblock,
}: {
  blockedKey: BlockedKey
  onUnblock: (pubkey: string) => Promise<void>
}) {
  const t = useMessages()
  const locale = useLocale()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const npub = npubOf(blockedKey.pubkey)

  async function unblock() {
    setBusy(true)
    setError(null)
    try {
      await onUnblock(blockedKey.pubkey)
    } catch (failure) {
      setError(describeError(failure, t.errors))
      setBusy(false)
    }
  }

  return (
    <li className="flex items-start justify-between gap-3 px-4 py-3">
      <div className="min-w-0">
        <p className="break-all font-mono text-sm leading-6">{npub}</p>
        <p className="text-muted text-sm">{t.blockedKeys.blocked(timeAgo(blockedKey.blockedAt, locale))}</p>
        <ErrorText>{error}</ErrorText>
      </div>
      <div className="flex shrink-0 items-center gap-1">
        <CopyButton text={npub} label={npub} />
        <button
          type="button"
          onClick={unblock}
          disabled={busy}
          aria-label={t.blockedKeys.unblockLabel(npub)}
          className="cursor-pointer rounded px-1.5 py-0.5 text-muted text-sm hover:bg-rule/60 hover:text-ink disabled:opacity-50"
        >
          {busy ? t.addresses.unblocking : t.addresses.unblock}
        </button>
      </div>
    </li>
  )
}
