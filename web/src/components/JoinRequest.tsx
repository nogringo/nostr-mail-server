import { type SubmitEvent, useState } from 'react'
import { useLocale, useMessages } from '../i18n'
import type { Account, Api, JoinRequest as JoinRequestState } from '../lib/api'
import { describeError } from '../lib/errors'
import { timeAgo } from '../lib/format'
import NpubNotice from './NpubNotice'
import { Button, ErrorText } from './ui'

const MAX_MESSAGE_LENGTH = 500

interface Props {
  api: Api
  pubkey: string
  request: Account['request']
  // Whether the admins take requests.
  open: boolean
}

// Shown to a key that is no member: whom to send its npub, or how to ask the admins.
export default function JoinRequest({ api, pubkey, request, open }: Props) {
  const t = useMessages().joinRequest
  const locale = useLocale()
  const [sent, setSent] = useState(request)
  const status = sent && describeRequest(sent)

  function describeRequest({ requestedAt, refused, written }: JoinRequestState) {
    if (refused) return written ? t.refused : t.triedRefused
    const when = timeAgo(requestedAt, locale)
    return written ? t.waiting(when) : t.tried(when)
  }

  return (
    <NpubNotice pubkey={pubkey} title={t.title} text={t.text}>
      {status && <p className="mt-4 border-rule border-t pt-4 text-sm">{status}</p>}
      {open && !sent?.written && (
        <RequestForm
          label={sent ? t.triedLabel : t.label}
          onSubmit={async (message) => setSent(await api.requestMembership(message))}
        />
      )}
    </NpubNotice>
  )
}

function RequestForm({ label, onSubmit }: { label: string; onSubmit: (message: string) => Promise<void> }) {
  const t = useMessages()
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    setBusy(true)
    setError(null)
    try {
      await onSubmit(message)
    } catch (failure) {
      setError(describeError(failure, t.errors))
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className="mt-4 border-rule border-t pt-4">
      <label htmlFor="join-message" className="block text-sm">
        {label}
      </label>
      <textarea
        id="join-message"
        rows={3}
        maxLength={MAX_MESSAGE_LENGTH}
        value={message}
        onChange={(event) => setMessage(event.target.value)}
        className="mt-2 w-full rounded-md border border-rule bg-surface px-3 py-2 text-sm"
      />
      <div className="mt-2 flex flex-wrap items-center gap-4">
        <Button type="submit" variant="secondary" disabled={!message.trim() || busy}>
          {busy ? t.joinRequest.submitting : t.joinRequest.submit}
        </Button>
        <ErrorText>{error}</ErrorText>
      </div>
    </form>
  )
}
