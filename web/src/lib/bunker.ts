// The requests a bunker has not answered. It may wait for its user on another device, so none has a time limit:
// the page tells what it waits for, and the user cancels.
export interface BunkerWait {
  // Where the bunker asks its user to approve, when it does so on a page of its own.
  authUrl: string | null
}

const cancels = new Set<() => void>()
const listeners = new Set<() => void>()
let wait: BunkerWait | null = null

// For useSyncExternalStore.
export function subscribeToBunkerWait(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function bunkerWait(): BunkerWait | null {
  return wait
}

export function showAuthUrl(authUrl: string): void {
  if (cancels.size > 0) update({ authUrl })
}

export function cancelBunkerRequests(): void {
  for (const cancel of cancels) cancel()
}

export async function untilAnswered<T>(request: Promise<T>, signal?: AbortSignal): Promise<T> {
  let cancel = () => {}
  const canceled = new Promise<never>((_, reject) => {
    cancel = () => reject(new Error('bunker_canceled'))
  })
  cancels.add(cancel)
  signal?.addEventListener('abort', cancel)
  if (signal?.aborted) cancel()
  if (!wait) update({ authUrl: null })

  try {
    return await Promise.race([request, canceled])
  } catch (error) {
    // nostr-tools names itself in its own errors, about the relays. The others are the bunker's answers.
    if (error instanceof Error && error.message.startsWith('nostr-tools/nip46:')) throw new Error('bunker_unreachable')
    throw error
  } finally {
    cancels.delete(cancel)
    signal?.removeEventListener('abort', cancel)
    if (cancels.size === 0) update(null)
  }
}

function update(next: BunkerWait | null): void {
  wait = next
  for (const listener of listeners) listener()
}
