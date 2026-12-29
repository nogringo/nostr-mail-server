import { useEffect, useState, useSyncExternalStore } from 'react'
import { useMessages } from '../i18n'
import { bunkerWait, cancelBunkerRequests, subscribeToBunkerWait } from '../lib/bunker'
import { Button } from './ui'

// A bunker that approves by itself answers sooner.
const QUIET_MS = 2000

// What the page waits for, over any part of it: every request to the server needs a signature.
export default function BunkerNotice() {
  const t = useMessages()
  const wait = useSyncExternalStore(subscribeToBunkerWait, bunkerWait)
  const waiting = wait !== null
  const [late, setLate] = useState(false)

  useEffect(() => {
    if (!waiting) return
    const timer = setTimeout(() => setLate(true), QUIET_MS)
    return () => {
      clearTimeout(timer)
      setLate(false)
    }
  }, [waiting])

  return (
    <div role="status" className="fixed inset-x-4 bottom-4 z-20 mx-auto max-w-2xl">
      {wait && (late || wait.authUrl) && (
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 rounded-md border border-rule bg-surface px-4 py-3 text-sm shadow-lg">
          <p className="min-w-0 flex-1 basis-64">
            {wait.authUrl ? t.signIn.approve : t.signIn.waitingForBunker}{' '}
            {wait.authUrl && (
              <a href={wait.authUrl} target="_blank" rel="noopener noreferrer" className="text-accent underline">
                {t.signIn.openApproval}
              </a>
            )}
          </p>
          <Button variant="quiet" onClick={cancelBunkerRequests}>
            {t.common.cancel}
          </Button>
        </div>
      )}
    </div>
  )
}
