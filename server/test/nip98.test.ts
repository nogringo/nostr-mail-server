import { expect, test } from 'vitest'
import { UsedTokens, verifyNip98 } from '../src/nip98.js'
import { API_HOST, authorization, signer } from './helpers.js'

const alice = signer()
const signedAt = 1_800_000_000

function verifyAfter(seconds: number, used: UsedTokens, createdAt = signedAt) {
  return verifyNip98(
    {
      authorization: tokens[createdAt],
      method: 'GET',
      host: API_HOST,
      path: '/account',
      bodyHash: null,
      nowSeconds: signedAt + seconds,
    },
    used,
  )
}

const tokens = Object.fromEntries(
  [signedAt, signedAt + 300].map((createdAt) => [
    createdAt,
    authorization(alice.sk, { method: 'GET', path: '/account', createdAt }),
  ]),
)

test('a request read for ten minutes before it is approved is accepted, not one dated a minute ahead', () => {
  expect(verifyAfter(600, new UsedTokens())).toEqual({ ok: true, pubkey: alice.pubkey })
  expect(verifyAfter(601, new UsedTokens())).toEqual({ ok: false, reason: 'stale_event' })
  expect(verifyAfter(-60, new UsedTokens())).toEqual({ ok: true, pubkey: alice.pubkey })
  expect(verifyAfter(-61, new UsedTokens())).toEqual({ ok: false, reason: 'stale_event' })
})

test('a token is remembered as long as it is accepted', () => {
  const used = new UsedTokens()

  expect(verifyAfter(0, used).ok).toBe(true)
  expect(verifyAfter(300, used, signedAt + 300).ok).toBe(true)
  expect(verifyAfter(600, used)).toEqual({ ok: false, reason: 'replayed_event' })
  expect(verifyAfter(900, used, signedAt + 300)).toEqual({ ok: false, reason: 'replayed_event' })
})
