import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { isKnownAdmin, rememberAdmin, subscribeToAdmins } from '../src/lib/admins'

beforeEach(() => {
  const items = new Map<string, string>()
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => items.set(key, value),
  })
})

afterEach(() => {
  vi.unstubAllGlobals()
})

test('remembers the keys the server says are admins', () => {
  rememberAdmin('alice', true)
  rememberAdmin('bob', true)
  rememberAdmin('alice', false)

  expect(isKnownAdmin('alice')).toBe(false)
  expect(isKnownAdmin('bob')).toBe(true)
})

test('tells its listeners that a key became an admin, until they leave', () => {
  const listener = vi.fn(() => isKnownAdmin('alice'))
  const unsubscribe = subscribeToAdmins(listener)

  rememberAdmin('alice', true)
  unsubscribe()
  rememberAdmin('alice', false)

  expect(listener).toHaveBeenCalledOnce()
  expect(listener).toHaveReturnedWith(true)
})

test('knows no admin when the browser keeps no storage', () => {
  vi.stubGlobal('localStorage', undefined)

  expect(() => rememberAdmin('alice', true)).not.toThrow()
  expect(isKnownAdmin('alice')).toBe(false)
})
