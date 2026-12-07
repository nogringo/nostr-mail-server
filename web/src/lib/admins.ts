// The keys the server told this browser are admins, so that every page links to
// the admin one without asking again.
const ADMINS_KEY = 'nostr-mail.admins'

const listeners = new Set<() => void>()

// For useSyncExternalStore.
export function subscribeToAdmins(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function isKnownAdmin(pubkey: string): boolean {
  return load().includes(pubkey)
}

export function rememberAdmin(pubkey: string, admin: boolean): void {
  const others = load().filter((other) => other !== pubkey)
  try {
    localStorage.setItem(ADMINS_KEY, JSON.stringify(admin ? [...others, pubkey] : others))
  } catch {}
  for (const listener of listeners) listener()
}

function load(): string[] {
  try {
    const admins = JSON.parse(localStorage.getItem(ADMINS_KEY) ?? '[]')
    return Array.isArray(admins) ? admins : []
  } catch {
    return []
  }
}
