import { expect, test } from 'vitest'
import { randomLocalPart } from '../src/address.js'
import { blocksSender, normalizeSender, senderNames } from '../src/senders.js'

test('a sender is an address or a domain, in lowercase', () => {
  expect(normalizeSender(' Spam@Sender.Example ')).toBe('spam@sender.example')
  expect(normalizeSender('Promo.Example.')).toBe('promo.example')
  expect(normalizeSender('news+tag@bücher.example')).toBe('news+tag@xn--bcher-kva.example')
})

test.each(['', 'localhost', 'example', '@example.com', 'a@', 'a@b', 'a b@example.com', '192.0.2.1'])(
  'normalizeSender rejects %j',
  (value) => {
    expect(normalizeSender(value)).toBeNull()
  },
)

test('a message is from the addresses of its From field and envelope, and the domains above them', () => {
  const message = Buffer.from('From: "News" <News@Mail.List.Example>, other@else.example\r\nSubject: Hi\r\n\r\nHi\r\n')

  expect(senderNames(message, 'bounce@sender.example').sort()).toEqual(
    [
      'news@mail.list.example',
      'mail.list.example',
      'list.example',
      'other@else.example',
      'else.example',
      'bounce@sender.example',
      'sender.example',
    ].sort(),
  )
  expect(senderNames(Buffer.from('Subject: Hi\r\n\r\nHi\r\n'), '')).toEqual([])
})

test('a blocked sender matches one of the names of a message', () => {
  const names = senderNames(Buffer.from('From: a@mail.spam.example\r\n\r\n'), '')

  expect(blocksSender(['spam.example'], names)).toBe(true)
  expect(blocksSender(['a@mail.spam.example'], names)).toBe(true)
  expect(blocksSender(['b@mail.spam.example', 'other.example'], names)).toBe(false)
})

test('a random local part is two words and three digits', () => {
  const names = Array.from({ length: 50 }, randomLocalPart)

  for (const name of names) expect(name).toMatch(/^[a-z]{3,8}_[a-z]{3,8}\d{3}$/)
  expect(new Set(names).size).toBe(50)
})
