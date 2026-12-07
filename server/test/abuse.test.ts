import { expect, test } from 'vitest'
import { buildApp } from '../src/app.js'
import type { DomainRepository } from '../src/types.js'
import {
  apiConfig,
  FakeDns,
  FakeRelayNetwork,
  MemoryDomainRepository,
  request,
  settingsStore,
  signer,
} from './helpers.js'

const MESSAGE = Buffer.from('From: spam@sender.example\r\nSubject: Spam\r\n\r\nHello\r\n')

function setup() {
  const repo = new MemoryDomainRepository()
  const admin = signer()
  const app = buildApp(
    repo,
    { ...apiConfig, adminPubkeys: [admin.pubkey] },
    new FakeDns(),
    new FakeRelayNetwork(),
    settingsStore(repo),
  )
  return { repo, app, admin }
}

async function report(repo: DomainRepository, domain: string, emailId = domain) {
  await repo.addAbuseReport({
    domain,
    emailId,
    mailFrom: 'spam@sender.example',
    from: 'spam@sender.example',
    subject: 'Spam',
    message: MESSAGE,
  })
}

test('the admin overview lists every abuse report, newest first', async () => {
  const { repo, app, admin } = setup()
  await report(repo, 'example.com')
  await report(repo, 'other.example')

  const response = await request(app, admin, 'GET', '/admin/domains')

  expect(response.json().abuseReports).toEqual([
    {
      id: 2,
      domain: 'other.example',
      mailFrom: 'spam@sender.example',
      from: 'spam@sender.example',
      subject: 'Spam',
      size: MESSAGE.length,
      receivedAt: expect.any(String),
    },
    expect.objectContaining({ id: 1, domain: 'example.com' }),
  ])

  await app.close()
})

test('an admin reads the message of any abuse report', async () => {
  const { repo, app, admin } = setup()
  await report(repo, 'example.com')

  const found = await request(app, admin, 'GET', '/admin/abuse-reports/1')
  const missing = await request(app, admin, 'GET', '/admin/abuse-reports/2')
  const invalid = await request(app, admin, 'GET', '/admin/abuse-reports/1e3')

  expect(found.statusCode).toBe(200)
  expect(found.headers['content-type']).toBe('message/rfc822')
  expect(found.rawPayload).toEqual(MESSAGE)
  expect(missing.json()).toEqual({ error: 'abuse_report_not_found' })
  expect(invalid.statusCode).toBe(404)

  await app.close()
})

test('only an admin reads or deletes an abuse report', async () => {
  const { repo, app } = setup()
  await report(repo, 'example.com')

  const read = await request(app, signer(), 'GET', '/admin/abuse-reports/1')
  const deleted = await request(app, signer(), 'DELETE', '/admin/abuse-reports/1')

  expect(read.statusCode).toBe(403)
  expect(deleted.statusCode).toBe(403)
  expect(repo.abuseReports).toHaveLength(1)

  await app.close()
})

test('an admin deletes an abuse report for good', async () => {
  const { repo, app, admin } = setup()
  await report(repo, 'example.com', 'one')
  await report(repo, 'example.com', 'two')

  const deleted = await request(app, admin, 'DELETE', '/admin/abuse-reports/1')
  const again = await request(app, admin, 'DELETE', '/admin/abuse-reports/1')
  const invalid = await request(app, admin, 'DELETE', '/admin/abuse-reports/0')
  const listed = await request(app, admin, 'GET', '/admin/domains')
  const read = await request(app, admin, 'GET', '/admin/abuse-reports/1')

  expect(deleted.statusCode).toBe(204)
  expect(again.statusCode).toBe(404)
  expect(again.json()).toEqual({ error: 'abuse_report_not_found' })
  expect(invalid.statusCode).toBe(404)
  expect(listed.json().abuseReports.map((kept: { id: number }) => kept.id)).toEqual([2])
  expect(read.statusCode).toBe(404)

  await app.close()
})
