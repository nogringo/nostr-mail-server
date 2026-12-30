import { expect, test } from 'vitest'
import { type Bounce, deliveryReport } from '../src/bounce.js'

function bounce(changes: Partial<Bounce> = {}): Bounce {
  return {
    domain: 'example.com',
    reportingMta: 'mx.example.org',
    mailFrom: 'alice@example.com',
    arrivalDate: new Date('2026-11-20T10:00:00Z'),
    failed: [{ address: 'bob@remote.example', response: '550 5.1.1 No such user' }],
    original: Buffer.from('From: alice@example.com\r\nSubject: Hi\r\n\r\nHello\r\n'),
    fits: (report) => report.length < 16 * 1024,
    language: 'en',
    ...changes,
  }
}

test('the report carries the headers of the email, not its body', () => {
  const report = deliveryReport(bounce()).toString()

  expect(report).toContain('Arrival-Date: Fri, 20 Nov 2026 10:00:00 +0000\r\n')
  expect(report).toContain('\r\n\r\nFrom: alice@example.com\r\nSubject: Hi\r\n--')
  expect(report).not.toContain('Hello')
  expect(report.endsWith('--\r\n')).toBe(true)
})

test('a reply from another server goes on one line of printable ASCII', () => {
  const failed = [{ address: 'bob@remote.example', response: '550-5.7.1 Refusé\r\n550 5.7.1 see https://x' }]

  const report = deliveryReport(bounce({ failed })).toString()

  expect(report).toContain('Diagnostic-Code: smtp; 550-5.7.1 Refus? 550 5.7.1 see https://x\r\n')
})

test('a report past the size leaves the headers out, then counts the recipients it cannot list', () => {
  const failed = Array.from({ length: 50 }, (_, index) => ({
    address: `recipient-${index}@remote.example`,
    response: `550 5.1.1 ${'x'.repeat(300)}`,
  }))
  const original = Buffer.from(`Subject: Hi\r\nX-Long: ${'y'.repeat(4000)}\r\n\r\nHello\r\n`)

  const report = deliveryReport(bounce({ failed, original }))

  expect(report.length).toBeLessThan(16 * 1024)
  const text = report.toString()
  expect(text).not.toContain('text/rfc822-headers')
  const listed = text.match(/^Final-Recipient: /gm)?.length ?? 0
  expect(listed).toBeGreaterThan(10)
  expect(text).toContain(`${50 - listed} other recipients did not get it either.`)
})

test('the report is written in the language of the sender, its machine-readable part as it is', () => {
  const failed = [
    { address: 'bob@remote.example', response: '550 5.1.1 No such user' },
    { address: 'carol@remote.example', response: `550 5.1.1 ${'x'.repeat(150)}` },
  ]

  const report = deliveryReport(bounce({ failed, language: 'fr', fits: ({ length }) => length < 1200 })).toString()

  expect(report).toContain('\r\nSubject: E-mail non =?UTF-8?Q?distribu=C3=A9?=\r\n')
  expect(report).toContain(
    'Content-Type: text/plain; charset=utf-8\r\nContent-Language: fr\r\nContent-Transfer-Encoding: 8bit\r\n\r\n' +
      'Ceci est le serveur de messagerie de example.com.\r\n',
  )
  expect(report).toContain("\r\n1 autre destinataire ne l'a pas reçu non plus.\r\n")
  expect(report).toContain('\r\nAction: failed\r\nStatus: 5.1.1\r\n')
})
