import { isUtf8 } from 'node:buffer'
import { expect, test } from 'vitest'
import { toUtf8 } from '../src/mime.js'

const lines = (...parts: string[]) => parts.join('\r\n')
const converted = (message: string) => toUtf8(Buffer.from(message, 'latin1')).toString('utf8')

test('a UTF-8 message stays as it is', () => {
  const message = Buffer.from('Subject: Été\r\n\r\nÉté\r\n')

  expect(toUtf8(message)).toBe(message)
})

test('a body in a charset it names goes to base64, its bytes and its charset kept', () => {
  const message = lines(
    'Subject: Hi',
    'Content-Type: text/plain; charset=iso-8859-1',
    'content-transfer-encoding: 8bit',
    'MIME-Version: 1.0',
    '',
    'été '.repeat(30),
  )

  const [header, body] = converted(message).split('\r\n\r\n')

  expect(header).toBe(
    lines(
      'Subject: Hi',
      'Content-Type: text/plain; charset=iso-8859-1',
      'MIME-Version: 1.0',
      'Content-Transfer-Encoding: base64',
    ),
  )
  expect(body.split('\r\n').map((line) => line.length)).toEqual([76, 76, 8])
  expect(Buffer.from(body, 'base64').toString('latin1')).toBe('été '.repeat(30))
})

test('raw header fields and text that names no charset are read as Windows-1252, field by field', () => {
  const utf8Field = Buffer.from('To: Zoé').toString('latin1')

  expect(converted(lines('Subject: \x80 été', utf8Field, '', 'été \x80'))).toBe(
    lines('Subject: € été', 'To: Zoé', '', 'été €'),
  )
})

test('only the parts in another charset change, nested ones included', () => {
  const utf8Part = Buffer.from('Content-Type: text/html; charset=utf-8\r\n\r\n<p>été</p>').toString('latin1')
  const message = (part: string[], forwarded: string[]) =>
    lines(
      'Content-Type: multipart/mixed; boundary="a+b"',
      '',
      'Preamble',
      '--a+b',
      'Content-Type: multipart/alternative; boundary="a+b--c"',
      '',
      '--a+b--c',
      ...part,
      '--a+b--c',
      utf8Part,
      '--a+b--c--',
      '',
      '--a+b  ',
      'Content-Type: message/rfc822',
      '',
      ...forwarded,
      '--a+b--',
      'Epilogue',
      '',
    )
  const type = 'Content-Type: text/plain; charset=iso-8859-1'
  const base64 = Buffer.from('été', 'latin1').toString('base64')
  const encoded = [type, 'Content-Transfer-Encoding: base64', '', base64]

  const result = converted(message([type, '', 'été'], ['Subject: Fwd', type, '', 'été']))

  expect(Buffer.from(result).toString('latin1')).toBe(message(encoded, ['Subject: Fwd', ...encoded]))
})

test('whatever the message, the result is UTF-8', () => {
  const nested = Array.from({ length: 50 }, (_, depth) =>
    lines(`Content-Type: multipart/mixed; boundary=b${depth}`, '', `--b${depth}`, ''),
  ).join('')
  const messages = [
    '\xe9',
    '\r\n\xe9',
    'Subject: \xe9',
    'Content-Type: multipart/mixed\r\n\r\n\xe9',
    'Content-Type: multipart/mixed; boundary=\xe9\r\n\r\n--\xe9\r\n\r\n\xe9',
    'Content-Type: multipart/mixed; boundary=b\r\n\r\n\xe9\r\n--b\r\n\r\n\xe9\r\n--b\r\n--b--\r\n\xe9',
    'Content-Type: multipart/mixed; boundary=b\r\nContent-Transfer-Encoding: base64\r\n\r\n--b\r\n\r\n\xe9',
    'Content-Type: text/plain; charset=koi8-r\r\nContent-Transfer-Encoding: quoted-printable\r\n\r\n\xe9',
    'Content-Type: message/delivery-status\r\n\r\n\xe9',
    'Content-Type: image/png\r\nContent-Transfer-Encoding: binary\r\n\r\n\x89PNG\0\n',
    `${nested}\r\n\xe9`,
  ]

  for (const message of messages) {
    expect(isUtf8(toUtf8(Buffer.from(message, 'latin1'))), JSON.stringify(message.slice(0, 80))).toBe(true)
  }
})
