import { expect, test } from 'vitest'
import { speaksForDomain } from '../src/names.js'

test.each([
  ...['abuse', 'postmaster', 'mailer-daemon', 'support', 'admin', 'root', 'no-reply', 'noreply'],
  ...['contact', 'help', 'billing', 'recovery', 'password-reset', 'official', 'ceo', '2fa'],
  ...['facturation', 'service_client', 'datenschutz', 'soporte', 'assistenza', 'suporte', 'tuki'],
])('%s speaks for a domain', (name) => {
  expect(speaksForDomain(name, 'example.com')).toBe(true)
})

test('so do several of them together, numbered, and the name of the domain', () => {
  for (const name of ['security-team', 'supportteam', 'customer.service', 'support24', 'billing_2027', 'team-it-3']) {
    expect(speaksForDomain(name, 'example.com'), name).toBe(true)
  }
  for (const name of ['my-brand', 'mybrand', 'mybrand24', 'support-mybrand', 'my.brand.security', 'mybrandhelp']) {
    expect(speaksForDomain(name, 'my-brand.example.com'), name).toBe(true)
    expect(speaksForDomain(name, 'example.com'), name).toBe(false)
  }
})

test('the other names are free', () => {
  for (const name of [
    'alice',
    'supporter',
    'alice-support',
    'ribbon_forest042',
    'netflix',
    'web3.0',
    'mary.law.son',
    '2027',
    '_',
  ]) {
    expect(speaksForDomain(name, 'example.com'), name).toBe(false)
  }
})

test('a long name is checked at once, even where the domain is called like one of them', () => {
  const start = performance.now()

  expect(speaksForDomain(`${'it'.repeat(31)}x`, 'it.example')).toBe(false)
  expect(speaksForDomain(`${'mailerdaemon'.repeat(5)}x`, 'mail.example')).toBe(false)

  expect(performance.now() - start).toBeLessThan(200)
})
