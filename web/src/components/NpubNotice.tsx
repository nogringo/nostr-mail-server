import type { ReactNode } from 'react'
import { useMessages } from '../i18n'
import { npubOf } from '../lib/format'
import { CopyButton } from './ui'

interface Props {
  pubkey: string
  title: string
  text: string
  children?: ReactNode
}

// Tells a key what it lacks, with the npub to send to whoever can help.
export default function NpubNotice({ pubkey, title, text, children }: Props) {
  const t = useMessages()
  const npub = npubOf(pubkey)

  return (
    <div className="max-w-xl rounded-lg border border-rule bg-surface px-4 py-4">
      <p className="font-medium">{title}</p>
      <p className="mt-1 text-muted text-sm">{text}</p>
      <p className="mt-3 flex items-center gap-2">
        <span className="min-w-0 break-all font-mono text-sm">{npub}</span>
        <CopyButton text={npub} label={t.common.yourNpub} />
      </p>
      {children}
    </div>
  )
}
