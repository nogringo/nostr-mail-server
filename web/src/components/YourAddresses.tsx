import { useState } from 'react'
import { useMessages } from '../i18n'
import { type Account, type Address, type AddressSettings, type Api, ApiError } from '../lib/api'
import { openDomains } from '../lib/domain'
import { describeError } from '../lib/errors'
import { AddressForm, AddressRow, type NewAddress, type RandomAddress, type Senders, withoutSender } from './Addresses'
import { ErrorText } from './ui'

// The addresses that deliver to this key, and the form to create more where it can.
export default function YourAddresses({ api, account, npub }: { api: Api; account: Account; npub: string }) {
  const t = useMessages()
  const { sharedDomains, receiveOnlyDomains, givenAddresses } = account
  const creatable = openDomains(account)
  const [addresses, setAddresses] = useState(account.addresses)
  const [error, setError] = useState<string | null>(null)

  function keep(address: Address) {
    setAddresses((list) =>
      [...list.filter((other) => other.address !== address.address), address].sort(
        (left, right) => left.domain.localeCompare(right.domain) || left.localPart.localeCompare(right.localPart),
      ),
    )
  }

  async function add({ domain, localPart, isPrivate }: NewAddress) {
    // The server lets an admin change any address, so a name in use would change someone else's settings.
    if (account.admin) {
      const { addresses: existing } = await api.listAddresses(domain)
      if (existing.some((other) => other.localPart === localPart.toLowerCase()))
        throw new ApiError('address_taken', 409)
    }
    keep(await api.putAddress(domain, localPart, { private: isPrivate }))
  }

  async function addRandom({ domain, isPrivate }: RandomAddress) {
    keep(await api.addRandomAddress(domain, { private: isPrivate }))
  }

  function senders(address: Address): Senders {
    const { domain, localPart } = address
    return {
      blocked: address.blockedSenders,
      onBlock: async (sender) => keep(await api.blockSender(domain, localPart, sender)),
      onUnblock: async (sender) => {
        await api.unblockSender(domain, localPart, sender)
        setAddresses((list) =>
          list.map((other) => (other.domain === domain ? withoutSender(other, localPart, sender) : other)),
        )
      },
    }
  }

  async function change(address: Address, settings: AddressSettings) {
    setError(null)
    try {
      keep(
        await api.putAddress(address.domain, address.localPart, {
          private: address.private,
          enabled: address.enabled,
          ...settings,
        }),
      )
    } catch (failure) {
      setError(describeError(failure, t.errors))
    }
  }

  async function remove(address: Address) {
    setError(null)
    try {
      await api.removeAddress(address.domain, address.localPart)
      setAddresses((list) => list.filter((other) => other.address !== address.address))
    } catch (failure) {
      setError(describeError(failure, t.errors))
    }
  }

  return (
    <>
      <ul className="mt-8 divide-y divide-rule rounded-lg border border-rule bg-surface empty:hidden">
        {addresses.map((address) => {
          const others = address.pubkeys.length - 1
          return (
            <AddressRow
              key={address.address}
              address={address.address}
              deliveredTo={others ? t.yourAddresses.withOthers(others) : t.common.yourKey}
              isPrivate={address.private || others > 0}
              enabled={address.enabled}
              receiveOnly={receiveOnlyDomains.includes(address.domain)}
              onTogglePrivacy={others ? undefined : () => change(address, { private: !address.private })}
              onToggleEnabled={() => change(address, { enabled: !address.enabled })}
              onRemove={() => remove(address)}
              counts={address}
              senders={senders(address)}
            />
          )
        })}
        {givenAddresses.map((address) => (
          <AddressRow key={address} address={address} deliveredTo={t.yourAddresses.given} />
        ))}
        {sharedDomains.map((domain) => (
          <AddressRow
            key={domain}
            address={`${npub}@${domain}`}
            deliveredTo={t.common.yourKey}
            receiveOnly={receiveOnlyDomains.includes(domain)}
          />
        ))}
      </ul>
      <ErrorText>{error}</ErrorText>
      {creatable.length > 0 && (
        <AddressForm
          domains={creatable}
          minNameLength={account.quotas.minNameLength ?? 0}
          onAdd={add}
          onAddRandom={addRandom}
        />
      )}
    </>
  )
}
