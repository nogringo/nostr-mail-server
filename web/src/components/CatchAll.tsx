import { type SubmitEvent, useState } from 'react'
import { useMessages } from '../i18n'
import type { Api, Domain } from '../lib/api'
import { describeError } from '../lib/errors'
import { npubOf } from '../lib/format'
import { Button, ErrorText } from './ui'

// Keyed by the key of the catch-all, so that a save shows what the server stored.
export default function CatchAll({
  domain,
  api,
  ownPubkey,
  onChange,
}: {
  domain: Domain
  api: Api
  ownPubkey: string
  onChange: (domain: Domain) => void
}) {
  const t = useMessages()
  const on = domain.catchAllPubkey !== null
  const current = npubOf(domain.catchAllPubkey ?? ownPubkey)
  const [key, setKey] = useState(current)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const ready = key.trim() !== '' && !(on && key.trim() === current)

  async function save(pubkey: string | null) {
    setBusy(true)
    setError(null)
    try {
      onChange(await api.setCatchAll(domain.domain, pubkey))
    } catch (failure) {
      setError(describeError(failure, t.errors))
    } finally {
      setBusy(false)
    }
  }

  function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    if (ready) void save(key.trim())
  }

  return (
    <form onSubmit={submit}>
      <h2 className="font-medium">
        {t.catchAll.title} <span className="font-normal text-muted">{on ? t.catchAll.on : t.catchAll.off}</span>
      </h2>
      <p className="mt-1 max-w-xl text-muted text-sm">{t.catchAll.note}</p>
      {domain.shared ? (
        <p className="mt-3 text-sm">{t.catchAll.blocked}</p>
      ) : (
        <>
          <label htmlFor="catch-all-key" className="mt-3 block text-sm">
            {t.catchAll.key}
          </label>
          <input
            id="catch-all-key"
            type="text"
            autoCapitalize="none"
            autoComplete="off"
            spellCheck={false}
            placeholder="npub1..."
            value={key}
            onChange={(event) => setKey(event.target.value)}
            className="mt-1 w-full rounded-md border border-rule bg-surface px-3 py-2 font-mono text-sm"
          />
          <div className="mt-3 flex flex-wrap items-center gap-4">
            <Button type="submit" variant="secondary" disabled={!ready || busy}>
              {on ? t.catchAll.change : t.catchAll.turnOn}
            </Button>
            {on && (
              <Button variant="quiet" onClick={() => save(null)} disabled={busy}>
                {t.catchAll.turnOff}
              </Button>
            )}
            <ErrorText>{error}</ErrorText>
          </div>
        </>
      )}
    </form>
  )
}
