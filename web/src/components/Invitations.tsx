import { useState } from 'react'
import { useLocale, useMessages } from '../i18n'
import type { Api, Membership } from '../lib/api'
import { npubOf, timeAgo } from '../lib/format'
import KeyForm from './KeyForm'

interface Props {
  api: Api
  membership: Membership
  // How many keys a member invites, or null for no limit.
  limit: number | null
}

export default function Invitations({ api, membership, limit }: Props) {
  const t = useMessages().invitations
  const locale = useLocale()
  const [invited, setInvited] = useState(membership.invited)
  const left = limit === null ? null : Math.max(0, limit - invited.length)
  const waiting = left !== 0 && new Date(membership.invitesFrom) > new Date()

  async function invite(key: string) {
    const member = await api.addMember(key)
    setInvited((list) => [...list, member])
  }

  return (
    <section aria-labelledby="invitations" className="mt-14">
      <h2 id="invitations" className="font-semibold text-xl tracking-tight">
        {t.title}
      </h2>
      <p className="mt-2 max-w-xl text-muted text-sm">{t.note}</p>
      <ul className="mt-4 divide-y divide-rule rounded-lg border border-rule bg-surface empty:hidden">
        {invited.map((member) => (
          <li key={member.pubkey} className="px-4 py-3">
            <p className="break-all font-mono text-sm leading-6">{npubOf(member.pubkey)}</p>
            <p className="text-muted text-sm">{t.invited(timeAgo(member.joinedAt, locale))}</p>
          </li>
        ))}
      </ul>
      {left !== null && <p className="mt-4 text-sm">{t.left(left)}</p>}
      {waiting && <p className="mt-1 text-sm">{t.waiting(timeAgo(membership.invitesFrom, locale))}</p>}
      {left !== 0 && !waiting && (
        <KeyForm id="invite-key" label={t.newKey} submit={t.submit} submitting={t.submitting} onSubmit={invite} />
      )}
    </section>
  )
}
