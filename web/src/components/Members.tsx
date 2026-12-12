import { useState } from 'react'
import { useLocale, useMessages } from '../i18n'
import type { AdminMember, BlockedKey } from '../lib/api'
import { describeError } from '../lib/errors'
import { npubOf, shortNpub, timeAgo } from '../lib/format'
import KeyForm from './KeyForm'
import KeySearch, { useKeySearch } from './KeySearch'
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
  const { members: t, keySearch: searchText } = useMessages()
  const blocked = new Set(blockedKeys.map(({ pubkey }) => pubkey))
  const search = useKeySearch(members.toReversed())

  return (
    <>
      <p className="max-w-xl text-muted text-sm">{t.note}</p>
      <KeyForm id="member-key" label={t.newKey} submit={t.submit} submitting={t.submitting} onSubmit={onAdd} />
      <div className="mt-6 space-y-3">
        {search.searchable && <KeySearch id="member-search" query={search.query} onChange={search.setQuery} />}
        {members.length === 0 && <p className="text-sm">{t.empty}</p>}
        {members.length > 0 && search.shown.length === 0 && <p className="text-sm">{searchText.notFound}</p>}
        {search.shown.length > 0 && (
          <ul className="divide-y divide-rule rounded-lg border border-rule bg-surface">
            {search.shown.map((member) => (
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
        {search.hidden > 0 && <p className="text-muted text-sm">{searchText.more(search.hidden)}</p>}
      </div>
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
