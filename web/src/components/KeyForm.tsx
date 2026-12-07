import { type SubmitEvent, useState } from 'react'
import { useMessages } from '../i18n'
import { describeError } from '../lib/errors'
import { Button, ErrorText } from './ui'

interface Props {
  id: string
  label: string
  submit: string
  submitting: string
  onSubmit: (key: string) => Promise<void>
}

// Takes one key, an npub or hex, and empties once it is taken.
export default function KeyForm({ id, label, submit, submitting, onSubmit }: Props) {
  const t = useMessages()
  const [key, setKey] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function send(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!key.trim()) return

    setBusy(true)
    setError(null)
    try {
      await onSubmit(key.trim())
      setKey('')
    } catch (failure) {
      setError(describeError(failure, t.errors))
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={send} className="mt-5 space-y-3">
      <div>
        <label htmlFor={id} className="block text-sm">
          {label}
        </label>
        <input
          id={id}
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
          {busy ? submitting : submit}
        </Button>
        <ErrorText>{error}</ErrorText>
      </div>
    </form>
  )
}
