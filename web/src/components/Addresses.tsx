import { type SubmitEvent, useEffect, useId, useState } from 'react'
import { useLocale, useMessages } from '../i18n'
import type { Address, AddressSettings, Api, DeletedAddress, SharedWith } from '../lib/api'
import { describeError } from '../lib/errors'
import { npubOf, shortNpub } from '../lib/format'
import { Button, CopyButton, ErrorText, FIELD, fieldError, ROW_BUTTON, Target } from './ui'

interface Props {
  domain: string
  shared: SharedWith | null
  api: Api
  ownPubkey: string
}

const byLocalPart = (left: { localPart: string }, right: { localPart: string }) =>
  left.localPart.localeCompare(right.localPart)

export default function Addresses({ domain, shared, api, ownPubkey }: Props) {
  const t = useMessages()
  const locale = useLocale()
  const [addresses, setAddresses] = useState<Address[]>([])
  const [deleted, setDeleted] = useState<DeletedAddress[]>([])
  const [error, setError] = useState<string | null>(null)
  const ownNpub = npubOf(ownPubkey)
  // As the server resolves npub addresses, but for an admin on the allowlist, which only its dashboard tells.
  const npubReceives =
    shared === 'everyone' ||
    addresses.some(({ pubkeys, enabled, ...address }) => enabled && !address.private && pubkeys.join() === ownPubkey)

  useEffect(() => {
    api.listAddresses(domain).then(
      (list) => {
        setAddresses(list.addresses)
        setDeleted(list.deletedAddresses)
      },
      (failure) => setError(describeError(failure, t.errors)),
    )
  }, [api, domain, t])

  function keep(address: Address) {
    setAddresses((list) =>
      [...list.filter((other) => other.localPart !== address.localPart), address].sort(byLocalPart),
    )
  }

  async function add({ localPart, pubkey, isPrivate }: NewAddress) {
    keep(await api.putAddress(domain, localPart, { pubkeys: [pubkey], private: isPrivate }))
  }

  async function addRandom({ pubkey, isPrivate }: RandomAddress) {
    keep(await api.addRandomAddress(domain, { pubkeys: [pubkey], private: isPrivate }))
  }

  function senders(address: Address): Senders {
    return {
      blocked: address.blockedSenders,
      onBlock: async (sender) => keep(await api.blockSender(domain, address.localPart, sender)),
      onUnblock: async (sender) => {
        await api.unblockSender(domain, address.localPart, sender)
        setAddresses((list) => list.map((other) => withoutSender(other, address.localPart, sender)))
      },
    }
  }

  async function save(address: Address, pubkeys: string[], settings: AddressSettings = {}) {
    keep(
      await api.putAddress(domain, address.localPart, {
        pubkeys,
        private: address.private,
        enabled: address.enabled,
        ...settings,
      }),
    )
  }

  async function change(address: Address, settings: AddressSettings) {
    setError(null)
    try {
      await save(address, address.pubkeys, settings)
    } catch (failure) {
      setError(describeError(failure, t.errors))
    }
  }

  async function remove(localPart: string) {
    setError(null)
    try {
      await api.removeAddress(domain, localPart)
      setAddresses((list) => list.filter((other) => other.localPart !== localPart))
      const entry = { domain, localPart, address: `${localPart}@${domain}`, deletedAt: new Date().toISOString() }
      setDeleted((list) => [...list, entry].sort(byLocalPart))
    } catch (failure) {
      setError(describeError(failure, t.errors))
    }
  }

  async function allow(localPart?: string) {
    setError(null)
    try {
      await api.allowDeletedAddresses(domain, localPart)
      setDeleted((list) => (localPart === undefined ? [] : list.filter((other) => other.localPart !== localPart)))
    } catch (failure) {
      setError(describeError(failure, t.errors))
    }
  }

  function deliveredTo(address: Address) {
    const keys = address.pubkeys.map((pubkey) => {
      if (pubkey === ownPubkey) return t.common.yourKey
      const key = shortNpub(npubOf(pubkey))
      return address.createdBy === pubkey ? t.addresses.createdBy(key) : key
    })
    return new Intl.ListFormat(locale).format(keys)
  }

  return (
    <div>
      <p className="text-muted text-sm">{t.addresses.intro}</p>
      <ul className="mt-3 divide-y divide-rule rounded-lg border border-rule bg-surface empty:hidden">
        {npubReceives && <AddressRow address={`${ownNpub}@${domain}`} deliveredTo={t.common.yourKey} />}
        {addresses.map((address) => {
          const several = address.pubkeys.length > 1
          return (
            <AddressRow
              key={address.localPart}
              address={address.address}
              deliveredTo={deliveredTo(address)}
              isPrivate={address.private || several}
              enabled={address.enabled}
              onTogglePrivacy={several ? undefined : () => change(address, { private: !address.private })}
              onToggleEnabled={() => change(address, { enabled: !address.enabled })}
              onRemove={() => remove(address.localPart)}
              keys={{
                pubkeys: address.pubkeys,
                ownPubkey,
                onSave: (pubkeys) => save(address, pubkeys),
              }}
              counts={address}
              senders={senders(address)}
            />
          )
        })}
      </ul>
      <ErrorText>{error}</ErrorText>
      <AddressForm domains={[domain]} defaultPubkey={ownNpub} onAdd={add} onAddRandom={addRandom} />
      {deleted.length > 0 && <DeletedAddresses deleted={deleted} onAllow={allow} />}
    </div>
  )
}

function DeletedAddresses({
  deleted,
  onAllow,
}: {
  deleted: DeletedAddress[]
  onAllow: (localPart?: string) => Promise<void>
}) {
  const t = useMessages().addresses
  const [busy, setBusy] = useState(false)

  async function allowAll() {
    setBusy(true)
    await onAllow()
    setBusy(false)
  }

  return (
    <details className="mt-8 text-sm">
      <summary className="w-fit cursor-pointer text-muted hover:text-ink pointer-coarse:py-3">
        {t.deleted(deleted.length)}
      </summary>
      <p className="mt-2 max-w-xl text-muted">{t.deletedNote}</p>
      <ul className="mt-3 divide-y divide-rule rounded-lg border border-rule bg-surface">
        {deleted.map((entry) => (
          <DeletedRow key={entry.localPart} address={entry.address} onAllow={() => onAllow(entry.localPart)} />
        ))}
      </ul>
      {deleted.length > 1 && (
        <Button variant="quiet" className="mt-3" onClick={allowAll} disabled={busy}>
          {busy ? t.allowing : t.allowAll}
        </Button>
      )}
    </details>
  )
}

function DeletedRow({ address, onAllow }: { address: string; onAllow: () => Promise<void> }) {
  const t = useMessages().addresses
  const [busy, setBusy] = useState(false)

  async function allow() {
    setBusy(true)
    await onAllow()
    setBusy(false)
  }

  return (
    <li className="flex items-start justify-between gap-3 px-4 py-2">
      <span className="min-w-0 break-all font-mono leading-6">{address}</span>
      <button type="button" onClick={allow} disabled={busy} className={`${ROW_BUTTON} hover:text-ink`}>
        {busy ? t.allowing : t.allowAgain}
        <Target>{address}</Target>
      </button>
    </li>
  )
}

interface Keys {
  pubkeys: string[]
  ownPubkey: string
  // Throws when the server refuses them.
  onSave: (pubkeys: string[]) => Promise<void>
}

// Each throws when the server refuses.
export interface Senders {
  blocked: string[]
  onBlock: (sender: string) => Promise<void>
  onUnblock: (sender: string) => Promise<void>
}

type Counts = Pick<Address, 'receivedCount' | 'blockedCount' | 'sentCount'>

export function withoutSender<T extends Pick<Address, 'localPart' | 'blockedSenders'>>(
  address: T,
  localPart: string,
  sender: string,
): T {
  if (address.localPart !== localPart) return address
  return { ...address, blockedSenders: address.blockedSenders.filter((other) => other !== sender) }
}

export function AddressRow({
  address,
  deliveredTo,
  isPrivate = false,
  enabled = true,
  receiveOnly = false,
  onTogglePrivacy,
  onToggleEnabled,
  onRemove,
  keys,
  counts,
  senders,
}: {
  address: string
  deliveredTo: string
  isPrivate?: boolean
  enabled?: boolean
  receiveOnly?: boolean
  onTogglePrivacy?: () => Promise<void>
  onToggleEnabled?: () => Promise<void>
  onRemove?: () => Promise<void>
  keys?: Keys
  counts?: Counts
  senders?: Senders
}) {
  const t = useMessages()
  const [pending, setPending] = useState<'privacy' | 'state' | 'removal' | null>(null)
  const [editingKeys, setEditingKeys] = useState(false)
  const [editingSenders, setEditingSenders] = useState(false)
  const keysId = useId()
  const sendersId = useId()

  async function run(action: 'privacy' | 'state' | 'removal', task: () => Promise<void>) {
    setPending(action)
    await task()
    setPending(null)
  }

  return (
    <li className="px-4 py-3">
      <div className="flex flex-col gap-1 sm:flex-row sm:items-start sm:justify-between sm:gap-3">
        <div className="min-w-0">
          <p className="break-all font-mono text-sm leading-6">
            {address}
            {isPrivate && <Tag>{t.addresses.private}</Tag>}
            {!enabled && <Tag>{t.addresses.disabled}</Tag>}
            {receiveOnly && <Tag>{t.addresses.receiveOnly}</Tag>}
          </p>
          <p className="text-muted text-sm">{t.common.deliveredTo(deliveredTo)}</p>
          {counts && (
            <p className="text-muted text-sm">
              {t.addresses.counts(counts.receivedCount, counts.blockedCount, counts.sentCount)}
            </p>
          )}
        </div>
        <div className="-ml-1.5 flex shrink-0 flex-wrap items-center gap-1 sm:ml-0">
          <CopyButton text={address} label={address} />
          {onTogglePrivacy && (
            <button
              type="button"
              onClick={() => run('privacy', onTogglePrivacy)}
              disabled={pending !== null}
              className={`${ROW_BUTTON} hover:text-ink`}
            >
              {pending === 'privacy' ? t.common.saving : isPrivate ? t.addresses.makePublic : t.addresses.makePrivate}
              <Target>{address}</Target>
            </button>
          )}
          {onToggleEnabled && (
            <button
              type="button"
              onClick={() => run('state', onToggleEnabled)}
              disabled={pending !== null}
              className={`${ROW_BUTTON} hover:text-ink`}
            >
              {pending === 'state' ? t.common.saving : enabled ? t.addresses.disable : t.addresses.enable}
              <Target>{address}</Target>
            </button>
          )}
          {keys && (
            <button
              type="button"
              onClick={() => setEditingKeys(!editingKeys)}
              aria-expanded={editingKeys}
              aria-controls={keysId}
              className={`${ROW_BUTTON} hover:text-ink`}
            >
              {t.addresses.keys}
              <Target>{address}</Target>
            </button>
          )}
          {senders && (
            <button
              type="button"
              onClick={() => setEditingSenders(!editingSenders)}
              aria-expanded={editingSenders}
              aria-controls={sendersId}
              className={`${ROW_BUTTON} hover:text-ink`}
            >
              {t.addresses.senders(senders.blocked.length)}
              <Target>{address}</Target>
            </button>
          )}
          {onRemove && (
            <button
              type="button"
              onClick={() => run('removal', onRemove)}
              disabled={pending !== null}
              className={`${ROW_BUTTON} hover:text-bad`}
            >
              {pending === 'removal' ? t.common.removing : t.common.remove}
              <Target>{address}</Target>
            </button>
          )}
        </div>
      </div>
      {keys && editingKeys && <KeyEditor id={keysId} keys={keys} />}
      {senders && editingSenders && <SenderEditor id={sendersId} senders={senders} />}
    </li>
  )
}

// Saves on each change. The last key cannot be removed: the address is removed instead.
function KeyEditor({ id, keys }: { id: string; keys: Keys }) {
  const t = useMessages()
  const [key, setKey] = useState('')
  const [pending, setPending] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const inputId = useId()
  const errorId = useId()

  async function save(pubkeys: string[], action: string): Promise<boolean> {
    setPending(action)
    setError(null)
    try {
      await keys.onSave(pubkeys)
      return true
    } catch (failure) {
      setError(describeError(failure, t.errors))
      return false
    } finally {
      setPending(null)
    }
  }

  async function add(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    if (key.trim() && (await save([...keys.pubkeys, key.trim()], 'add'))) setKey('')
  }

  return (
    <div id={id} className="mt-3 border-rule border-t pt-3">
      <p className="max-w-xl text-muted text-sm">{t.addresses.keysNote}</p>
      <ul className="mt-3 space-y-1">
        {keys.pubkeys.map((pubkey) => {
          const npub = npubOf(pubkey)
          return (
            <li key={pubkey} className="flex items-start justify-between gap-3">
              <span className="min-w-0 break-all font-mono text-sm leading-6">
                {npub}
                {pubkey === keys.ownPubkey && <Tag>{t.common.yourKey}</Tag>}
              </span>
              {keys.pubkeys.length > 1 && (
                <button
                  type="button"
                  onClick={() =>
                    save(
                      keys.pubkeys.filter((other) => other !== pubkey),
                      pubkey,
                    )
                  }
                  disabled={pending !== null}
                  className={`${ROW_BUTTON} hover:text-bad`}
                >
                  {pending === pubkey ? t.addresses.removingKey : t.addresses.removeKey}
                  <Target>{npub}</Target>
                </button>
              )}
            </li>
          )
        })}
      </ul>
      <form onSubmit={add} className="mt-3">
        <label htmlFor={inputId} className="block text-sm">
          {t.addresses.newKey}
        </label>
        <div className="mt-1 flex flex-wrap gap-2">
          <input
            id={inputId}
            type="text"
            autoCapitalize="none"
            autoComplete="off"
            spellCheck={false}
            placeholder="npub1..."
            {...fieldError(error, errorId)}
            value={key}
            onChange={(event) => setKey(event.target.value)}
            className={`${FIELD} min-w-0 flex-1 basis-64 font-mono`}
          />
          <Button type="submit" variant="secondary" disabled={!key.trim() || pending !== null}>
            {pending === 'add' ? t.addresses.adding : t.addresses.addKey}
          </Button>
        </div>
      </form>
      <ErrorText id={errorId}>{error}</ErrorText>
    </div>
  )
}

function SenderEditor({ id, senders }: { id: string; senders: Senders }) {
  const t = useMessages()
  const [sender, setSender] = useState('')
  const [pending, setPending] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const inputId = useId()
  const errorId = useId()

  async function run(task: () => Promise<void>, action: string): Promise<boolean> {
    setPending(action)
    setError(null)
    try {
      await task()
      return true
    } catch (failure) {
      setError(describeError(failure, t.errors))
      return false
    } finally {
      setPending(null)
    }
  }

  async function block(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    const value = sender.trim()
    if (value && (await run(() => senders.onBlock(value), 'block'))) setSender('')
  }

  return (
    <div id={id} className="mt-3 border-rule border-t pt-3">
      <p className="max-w-xl text-muted text-sm">{t.addresses.sendersNote}</p>
      {senders.blocked.length > 0 && (
        <ul className="mt-3 space-y-1">
          {senders.blocked.map((blocked) => (
            <li key={blocked} className="flex items-start justify-between gap-3">
              <span className="min-w-0 break-all font-mono text-sm leading-6">{blocked}</span>
              <button
                type="button"
                onClick={() => run(() => senders.onUnblock(blocked), blocked)}
                disabled={pending !== null}
                className={`${ROW_BUTTON} hover:text-ink`}
              >
                {pending === blocked ? t.addresses.unblocking : t.addresses.unblock}
                <Target>{blocked}</Target>
              </button>
            </li>
          ))}
        </ul>
      )}
      <form onSubmit={block} className="mt-3">
        <label htmlFor={inputId} className="block text-sm">
          {t.addresses.newSender}
        </label>
        <div className="mt-1 flex flex-wrap gap-2">
          <input
            id={inputId}
            type="text"
            autoCapitalize="none"
            autoComplete="off"
            spellCheck={false}
            placeholder={t.addresses.senderPlaceholder}
            {...fieldError(error, errorId)}
            value={sender}
            onChange={(event) => setSender(event.target.value)}
            className={`${FIELD} min-w-0 flex-1 basis-64 font-mono`}
          />
          <Button type="submit" variant="secondary" disabled={!sender.trim() || pending !== null}>
            {pending === 'block' ? t.addresses.blocking : t.addresses.block}
          </Button>
        </div>
      </form>
      <ErrorText id={errorId}>{error}</ErrorText>
    </div>
  )
}

function Tag({ children }: { children: string }) {
  return (
    <span className="ml-2 whitespace-nowrap rounded border border-rule px-1.5 py-px font-sans text-muted text-xs">
      {children}
    </span>
  )
}

export interface NewAddress {
  domain: string
  localPart: string
  pubkey: string
  isPrivate: boolean
}

// The server picks its name.
export type RandomAddress = Omit<NewAddress, 'localPart'>

// Without a default pubkey, the form does not ask which key the address delivers to.
export function AddressForm({
  domains,
  defaultPubkey,
  minNameLength = 0,
  onAdd,
  onAddRandom,
}: {
  domains: string[]
  defaultPubkey?: string
  minNameLength?: number
  onAdd: (address: NewAddress) => Promise<void>
  onAddRandom: (address: RandomAddress) => Promise<void>
}) {
  const t = useMessages()
  const [localPart, setLocalPart] = useState('')
  const [domain, setDomain] = useState(domains[0])
  const [pubkey, setPubkey] = useState(defaultPubkey ?? '')
  const [isPrivate, setIsPrivate] = useState(false)
  const [pending, setPending] = useState<'name' | 'random' | null>(null)
  const [error, setError] = useState<string | null>(null)
  const id = useId()
  const asksPubkey = defaultPubkey !== undefined
  const hasPubkey = !asksPubkey || pubkey.trim() !== ''
  const ready = localPart.trim() !== '' && hasPubkey

  async function run(action: 'name' | 'random', task: () => Promise<void>) {
    setPending(action)
    setError(null)
    try {
      await task()
    } catch (failure) {
      setError(describeError(failure, t.errors))
    } finally {
      setPending(null)
    }
  }

  async function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!ready) return

    await run('name', async () => {
      await onAdd({ domain, localPart: localPart.trim().toLowerCase(), pubkey: pubkey.trim(), isPrivate })
      setLocalPart('')
    })
  }

  function addRandom() {
    if (hasPubkey) void run('random', () => onAddRandom({ domain, pubkey: pubkey.trim(), isPrivate }))
  }

  return (
    <form onSubmit={submit} className="mt-5 space-y-3">
      <div>
        <label htmlFor={id} className="block text-sm">
          {t.addresses.newAddress}
        </label>
        <div className="mt-1 flex flex-wrap items-baseline font-mono">
          <input
            id={id}
            type="text"
            autoCapitalize="none"
            autoComplete="off"
            spellCheck={false}
            placeholder={t.addresses.namePlaceholder}
            aria-invalid={error !== null}
            aria-describedby={
              [minNameLength > 1 && `${id}-length`, error && `${id}-error`].filter(Boolean).join(' ') || undefined
            }
            size={Math.max(localPart.length, 4)}
            value={localPart}
            onChange={(event) => setLocalPart(event.target.value)}
            className="min-w-0 border-field border-b-2 bg-transparent caret-accent focus:border-accent focus:outline-hidden pointer-coarse:py-2.5"
          />
          {domains.length > 1 ? (
            <>
              <span className="text-muted">@</span>
              <select
                aria-label={t.common.domain}
                value={domain}
                onChange={(event) => setDomain(event.target.value)}
                className="min-w-0 cursor-pointer border-field border-b-2 bg-transparent text-muted focus:border-accent focus:outline-hidden pointer-coarse:py-2.5"
              >
                {domains.map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
              </select>
            </>
          ) : (
            <span className="text-muted">@{domain}</span>
          )}
        </div>
        {minNameLength > 1 && (
          <p id={`${id}-length`} className="mt-1 text-muted text-sm">
            {t.addresses.nameLength(minNameLength)}
          </p>
        )}
      </div>
      {asksPubkey && (
        <div>
          <label htmlFor={`${id}-pubkey`} className="block text-sm">
            {t.addresses.deliveredTo}
          </label>
          <input
            id={`${id}-pubkey`}
            type="text"
            autoCapitalize="none"
            autoComplete="off"
            spellCheck={false}
            placeholder="npub1..."
            aria-describedby={error ? `${id}-error` : undefined}
            value={pubkey}
            onChange={(event) => setPubkey(event.target.value)}
            className={`${FIELD} mt-1 w-full font-mono`}
          />
        </div>
      )}
      <label className="flex w-fit cursor-pointer items-start gap-2 text-sm pointer-coarse:py-1">
        <input
          type="checkbox"
          checked={isPrivate}
          onChange={(event) => setIsPrivate(event.target.checked)}
          className="mt-1 accent-accent"
        />
        <span>
          {t.addresses.private}
          <span className="block text-muted">{t.addresses.privateNote}</span>
        </span>
      </label>
      <div className="flex flex-wrap items-center gap-4">
        <Button type="submit" variant="secondary" disabled={!ready || pending !== null}>
          {pending === 'name' ? t.addresses.adding : t.addresses.add}
        </Button>
        <Button
          variant="quiet"
          onClick={addRandom}
          disabled={!hasPubkey || pending !== null}
          aria-describedby={`${id}-random`}
        >
          {pending === 'random' ? t.addresses.adding : t.addresses.addRandom}
        </Button>
        <ErrorText id={`${id}-error`}>{error}</ErrorText>
      </div>
      <p id={`${id}-random`} className="text-muted text-sm">
        {t.addresses.randomNote}
      </p>
    </form>
  )
}
