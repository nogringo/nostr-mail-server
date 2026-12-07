import { useState } from 'react'
import { useLocale, useMessages } from '../i18n'
import type { AdminMember, BlockedKey } from '../lib/api'
import { describeError } from '../lib/errors'
import { npubOf, shortNpub, timeAgo } from '../lib/format'
import KeyForm from './KeyForm'
import { Button, CopyButton, ErrorText } from './ui'

interface Props {
  members: AdminMember[]
  blockedKeys: BlockedKey[]
  onAdd: (key: string) => Promise<void>
  onBlock: (pubkey: string) => Promise<void>
  // Blocks everyone the member brought in too.
  onBlockBranch: (pubkey: string) => Promise<void>
}

// The newest first, as the ones to keep an eye on.
export default function Members({ members, blockedKeys, onAdd, onBlock, onBlockBranch }: Props) {
  const t = useMessages().members
  const blocked = new Set(blockedKeys.map(({ pubkey }) => pubkey))

  return (
    <>
      <p className="max-w-xl text-muted text-sm">{t.note}</p>
      {members.length === 0 ? (
        <p className="mt-3 text-sm">{t.empty}</p>
      ) : (
        <ul className="mt-3 divide-y divide-rule rounded-lg border border-rule bg-surface">
          {members.toReversed().map((member) => (
            <MemberRow
              key={member.pubkey}
              member={member}
              blocked={blocked.has(member.pubkey)}
              onBlock={() => onBlock(member.pubkey)}
              onBlockBranch={() => onBlockBranch(member.pubkey)}
            />
          ))}
        </ul>
      )}
      <KeyForm id="member-key" label={t.newKey} submit={t.submit} submitting={t.submitting} onSubmit={onAdd} />
    </>
  )
}

interface RowProps {
  member: AdminMember
  blocked: boolean
  onBlock: () => Promise<void>
  onBlockBranch: () => Promise<void>
}

function MemberRow({ member, blocked, onBlock, onBlockBranch }: RowProps) {
  const t = useMessages()
  const locale = useLocale()
  const [confirming, setConfirming] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const npub = npubOf(member.pubkey)

  async function run(block: () => Promise<void>) {
    setBusy(true)
    setError(null)
    try {
      await block()
      setConfirming(false)
    } catch (failure) {
      setError(describeError(failure, t.errors))
    } finally {
      setBusy(false)
    }
  }

  return (
    <li className="px-4 py-3">
      <div className="flex items-start justify-between gap-3">
        <p className="min-w-0 break-all font-mono text-sm leading-6">{npub}</p>
        <CopyButton text={npub} label={npub} />
      </div>
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-muted text-sm">
        <span>{t.members.invitedBy(shortNpub(npubOf(member.invitedBy)), timeAgo(member.joinedAt, locale))}</span>
        {member.broughtIn > 0 && <span>{t.members.broughtIn(member.broughtIn)}</span>}
        {blocked && <span className="text-bad">{t.members.blocked}</span>}
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm empty:hidden">
        {confirming ? (
          <>
            <span>{t.members.confirmBranch(member.broughtIn)}</span>
            <Button variant="quiet" className="text-bad" onClick={() => run(onBlockBranch)} disabled={busy}>
              {busy ? t.addresses.blocking : t.members.blockBranch}
            </Button>
            <Button variant="quiet" onClick={() => setConfirming(false)} disabled={busy}>
              {t.common.cancel}
            </Button>
          </>
        ) : (
          <>
            {!blocked && (
              <Button
                variant="quiet"
                onClick={() => run(onBlock)}
                disabled={busy}
                aria-label={t.members.blockLabel(npub)}
              >
                {busy ? t.addresses.blocking : t.addresses.block}
              </Button>
            )}
            {member.broughtIn > 0 && (
              <Button
                variant="quiet"
                onClick={() => setConfirming(true)}
                disabled={busy}
                aria-label={t.members.blockBranchLabel(npub)}
              >
                {t.members.blockBranch}
              </Button>
            )}
          </>
        )}
      </div>
      <ErrorText>{error}</ErrorText>
    </li>
  )
}
