import type { DomainRepository, Member, MembershipRequest, Quotas } from './types.js'

const DAY_MS = 24 * 3600_000
// The last date JavaScript holds, for a delay an admin sets past it.
const MAX_DATE_MS = 8.64e15

// Whether the key sends from its npub address and the addresses it creates. A new key costs nothing, so one nobody
// vouches for only receives.
export async function isVouchedFor(repo: DomainRepository, admins: string[], pubkey: string): Promise<boolean> {
  return admins.includes(pubkey) || (await repo.findMember(pubkey)) !== null || (await repo.isListedKey(pubkey))
}

export function invitesFrom({ joinedAt }: Pick<Member, 'joinedAt'>, { daysBeforeInviting }: Quotas): Date {
  return new Date(Math.min(Date.parse(joinedAt) + (daysBeforeInviting ?? 0) * DAY_MS, MAX_DATE_MS))
}

// Finds everyone a key brought in, directly or not. A member who became an admin is left out, with those it invited.
export function branchLookup(members: Member[], admins: string[]): (pubkey: string) => string[] {
  const invited = new Map<string, string[]>()
  for (const { pubkey, invitedBy } of members) {
    if (!admins.includes(pubkey)) invited.set(invitedBy, [...(invited.get(invitedBy) ?? []), pubkey])
  }

  return (pubkey) => {
    // A former admin can be invited by someone it brought in: the set ends the loop.
    const branch = new Set([pubkey])
    for (const inviter of branch) {
      for (const member of invited.get(inviter) ?? []) branch.add(member)
    }
    branch.delete(pubkey)
    return [...branch]
  }
}

export type RankedRequest = MembershipRequest & { followers: number | null }

// The most followed by the members first, so that the keys robots make end up last. Then those that wrote a message,
// the oldest address, and the oldest request.
export function rankRequests(requests: MembershipRequest[], followers: Map<string, number> | null): RankedRequest[] {
  const age = (date: string | null) => (date ? Date.parse(date) : Number.MAX_SAFE_INTEGER)
  return requests
    .map((request) => ({ ...request, followers: followers?.get(request.pubkey) ?? null }))
    .sort(
      (left, right) =>
        (right.followers ?? 0) - (left.followers ?? 0) ||
        Number(left.message === null) - Number(right.message === null) ||
        age(left.addressSince) - age(right.addressSince) ||
        age(left.requestedAt) - age(right.requestedAt),
    )
}
