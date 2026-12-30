import { createRumor } from 'nostr-tools/nip59'
import { expect, test } from 'vitest'
import { EMAIL_KIND, fitsInline, MAX_INLINE_RUMOR_BYTES, wrapInboundEmail } from '../src/inbound.js'
import { jsonBytes, STRFRY_MAX_EVENT_BYTES, signer } from './helpers.js'

const envelope = { mailFrom: 'alice@sender.example', emailId: 'a'.repeat(64), summary: { subject: 'Hello' } }

test('an email goes inline as long as relays take its gift wrap, to the byte', () => {
  const [writer, bob] = [signer(), signer()]
  const wrapBytes = (mime: string) =>
    jsonBytes(wrapInboundEmail({ ...envelope, body: { mime } }, writer.sk, bob.pubkey))
  const tags = [
    ['email-id', envelope.emailId],
    ['mail-from', envelope.mailFrom],
    ['subject', 'Hello'],
  ]
  const empty = jsonBytes(createRumor({ kind: EMAIL_KIND, tags, content: '' }, writer.sk))
  const largest = 'x'.repeat(MAX_INLINE_RUMOR_BYTES - empty)

  expect(fitsInline(envelope, Buffer.from(largest), writer.sk)).toBe(true)
  expect(wrapBytes(largest)).toBeLessThanOrEqual(STRFRY_MAX_EVENT_BYTES)
  expect(fitsInline(envelope, Buffer.from(`${largest}x`), writer.sk)).toBe(false)
  expect(wrapBytes(`${largest}x`)).toBeGreaterThan(STRFRY_MAX_EVENT_BYTES)
})

test('the characters JSON escapes count for the size they take there', () => {
  const writer = signer()

  expect(fitsInline(envelope, Buffer.from('x'.repeat(20_000)), writer.sk)).toBe(true)
  expect(fitsInline(envelope, Buffer.from('\r\n'.repeat(10_000)), writer.sk)).toBe(false)
})
