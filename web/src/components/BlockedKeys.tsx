import { type SubmitEvent, useState } from 'react'
import { useLocale, useMessages } from '../i18n'
import type { BlockedKey } from '../lib/api'
import { describeError } from '../lib/errors'
import { npubOf, timeAgo } from '../lib/format'
import { Button, CopyButton, ErrorText } from './ui'

interface Props {
  blockedKeys: BlockedKey[]
  onBlock: (key: string) => Promise<void>
  onUnblock: (pubkey: string) => Promise<void>
}

export default function BlockedKeys({ blockedKeys, onBlock, onUnblock }: Props) {
  const t = useMessages().blockedKeys

  return (
    <>
      <p className="max-w-xl text-muted text-sm">{t.note}</p>
      {blockedKeys.length === 0 ? (
        <p className="mt-3 text-sm">{t.empty}</p>
      ) : (
        <ul className="mt-3 divide-y divide-rule rounded-lg border border-rule bg-surface">
          {blockedKeys.map((blockedKey) => (
            <BlockedKeyRow key={blockedKey.pubkey} blockedKey={blockedKey} onUnblock={onUnblock} />
          ))}
        </ul>
      )}
      <BlockKeyForm onBlock={onBlock} />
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

function BlockKeyForm({ onBlock }: { onBlock: (key: string) => Promise<void> }) {
  const t = useMessages()
  const [key, setKey] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!key.trim()) return

    setBusy(true)
    setError(null)
    try {
      await onBlock(key.trim())
      setKey('')
    } catch (failure) {
      setError(describeError(failure, t.errors))
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className="mt-5 space-y-3">
      <div>
        <label htmlFor="block-key" className="block text-sm">
          {t.blockedKeys.newKey}
        </label>
        <input
          id="block-key"
          type="text"
          autoCapitalize="none"
          autoComplete="off"
          spellCheck={false}
          placeholder="npub1..."
          value={key}
          onChange={(event) => setKey(event.target.value)}
          className="mt-1 w-full rounded-md border border-rule bg-surface px-3 py-2 font-mono text-sm"
        />
      </div>
      <div className="flex flex-wrap items-center gap-4">
        <Button type="submit" variant="secondary" disabled={!key.trim() || busy}>
          {busy ? t.addresses.blocking : t.blockedKeys.submit}
        </Button>
        <ErrorText>{error}</ErrorText>
      </div>
    </form>
  )
}
