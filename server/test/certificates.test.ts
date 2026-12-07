import { expect, test } from 'vitest'
import { buildApp } from '../src/app.js'
import {
  apiConfig,
  connectDomain,
  FakeDns,
  FakeRelayNetwork,
  MemoryDomainRepository,
  settingsStore,
} from './helpers.js'

test('only a connected domain is allowed a certificate', async () => {
  const repo = new MemoryDomainRepository()
  const app = buildApp(repo, apiConfig, new FakeDns(), new FakeRelayNetwork(), settingsStore(repo))
  await connectDomain(repo, 'example.com')
  await connectDomain(repo, 'removed.example')
  await repo.deleteDomain('removed.example')
  const ask = (query: string) => app.inject({ method: 'GET', url: `/certificates/allowed${query}` })

  expect((await ask('?domain=example.com')).statusCode).toBe(200)
  expect((await ask('?domain=Example.COM')).statusCode).toBe(200)
  for (const query of ['?domain=removed.example', '?domain=unknown.example', '?domain=localhost', '']) {
    expect((await ask(query)).statusCode, query).toBe(404)
  }

  await app.close()
})
