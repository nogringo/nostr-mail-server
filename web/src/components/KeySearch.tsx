import { useState } from 'react'
import { useMessages } from '../i18n'
import { findKeys } from '../lib/format'

const SHOWN_KEYS = 50

// A long list shows its first keys, and the others through the search.
export function useKeySearch<T extends { pubkey: string }>(keys: T[]) {
  const [query, setQuery] = useState('')
  const found = findKeys(keys, query)
  return {
    query,
    setQuery,
    // Stays while it filters, should the list get shorter.
    searchable: keys.length > SHOWN_KEYS || query !== '',
    shown: found.slice(0, SHOWN_KEYS),
    hidden: Math.max(0, found.length - SHOWN_KEYS),
  }
}

interface Props {
  id: string
  query: string
  onChange: (query: string) => void
}

export default function KeySearch({ id, query, onChange }: Props) {
  const t = useMessages().keySearch

  return (
    <div>
      <label htmlFor={id} className="block text-sm">
        {t.label}
      </label>
      <input
        id={id}
        type="search"
        autoCapitalize="none"
        autoComplete="off"
        spellCheck={false}
        placeholder="npub1..."
        value={query}
        onChange={(event) => onChange(event.target.value)}
        className="mt-1 w-full rounded-md border border-rule bg-surface px-3 py-2 font-mono text-sm"
      />
    </div>
  )
}
