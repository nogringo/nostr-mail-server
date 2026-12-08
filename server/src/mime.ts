import { isUtf8 } from 'node:buffer'
import libmime from 'libmime'

const FIELD_START = /(?<=\n)(?![ \t])/
const MAX_MIME_DEPTH = 20
const ASCII_BOUNDARY = /^[\x20-\x7e]+$/
const windows1252 = new TextDecoder('windows-1252')

export interface SplitMessage {
  // Each field with its folded lines and line break.
  fields: string[]
  // The blank line and the body.
  rest: string
}

// Latin-1 keeps every byte, so joining the parts gives the message back.
export function splitHeader(message: Buffer): SplitMessage {
  const text = message.toString('latin1')
  // The leading newline lets a message without header fields end its header at 0.
  const blankLine = `\n${text}`.search(/\n\r?\n/)
  const headerEnd = blankLine === -1 ? text.length : blankLine
  return { fields: text.slice(0, headerEnd).split(FIELD_START), rest: text.slice(headerEnd) }
}

// The unfolded values of the fields with this name.
export function fieldValues(message: Buffer, name: string): string[] {
  return valuesIn(splitHeader(message).fields, name)
}

function valuesIn(fields: string[], name: string): string[] {
  const prefix = new RegExp(`^${name}[ \\t]*:`, 'i')
  return fields
    .filter((field) => prefix.test(field))
    .map((field) =>
      field
        .slice(field.indexOf(':') + 1)
        .replace(/\r?\n(?=[ \t])/g, '')
        .trim(),
    )
}

// The first field with this name, raw UTF-8 (RFC 6532) and encoded words (RFC 2047) decoded.
export function decodedField(message: Buffer, name: string): string {
  const [value = ''] = fieldValues(message, name)
  return libmime.decodeWords(Buffer.from(value, 'latin1').toString('utf8'))
}

// The message without the fields of this name.
export function removeFields(message: Buffer, name: string): Buffer {
  const prefix = new RegExp(`^${name}[ \\t]*:`, 'i')
  const { fields, rest } = splitHeader(message)
  const kept = fields.filter((field) => !prefix.test(field))
  return kept.length === fields.length ? message : Buffer.from(kept.join('') + rest, 'latin1')
}

// The message as UTF-8 text, all that a rumor holds and that Nostr Mail clients read in a blob. A body in another
// charset goes to base64, as RFC 6152 has a relay do for a server without 8BITMIME. Text that names no charset, raw
// header fields included, is read as Windows-1252.
export function toUtf8(message: Buffer, depth = 0): Buffer {
  if (isUtf8(message)) return message

  const { fields, rest } = splitHeader(message)
  const [blankLine] = /^(\r?\n)?/.exec(rest) ?? ['']
  const body = Buffer.from(rest.slice(blankLine.length), 'latin1')
  const { value, params } = libmime.parseHeaderValue(valuesIn(fields, 'content-type')[0] || 'text/plain')
  const type = value.toLowerCase()
  const encoding = valuesIn(fields, 'content-transfer-encoding')[0]?.toLowerCase() || '7bit'
  const unencoded = ['7bit', '8bit', 'binary'].includes(encoding)
  const join = (kept: string[], converted: Buffer) =>
    Buffer.concat([...kept.map((field) => textToUtf8(Buffer.from(field, 'latin1'))), Buffer.from(blankLine), converted])

  // RFC 2045 6.4: a composite type is never encoded itself, only the parts it holds.
  if (/^(multipart|message)\//.test(type)) {
    const opened = unencoded && depth < MAX_MIME_DEPTH
    if (opened && type === 'message/rfc822') return join(fields, toUtf8(body, depth + 1))
    if (opened && ASCII_BOUNDARY.test(params.boundary ?? '')) {
      return join(fields, partsToUtf8(body, params.boundary, depth))
    }
    return join(fields, textToUtf8(body))
  }
  const unknownCharset = type.startsWith('text/') && /^(us-ascii)?$/i.test(params.charset ?? '')
  if (!unencoded || unknownCharset || isUtf8(body)) return join(fields, textToUtf8(body))

  const kept = fields.filter((field) => !/^content-transfer-encoding[ \t]*:/i.test(field))
  return join([...kept, 'Content-Transfer-Encoding: base64\r\n'], Buffer.from(base64Lines(body)))
}

function partsToUtf8(body: Buffer, boundary: string, depth: number): Buffer {
  const text = body.toString('latin1')
  const escaped = boundary.replace(/[\\^$.*+?()[\]{}|]/g, '\\$&')
  const converted: Buffer[] = []
  let copied = 0
  const convert = (start: number, end: number, isPart: boolean) => {
    const bytes = body.subarray(start, end)
    if (isUtf8(bytes)) return

    converted.push(body.subarray(copied, start), isPart ? toUtf8(bytes, depth + 1) : textToUtf8(bytes))
    copied = end
  }

  let start = 0
  let isPart = false
  // The line break before a delimiter belongs to it.
  for (const match of text.matchAll(new RegExp(`(?:^|\\r?\\n)--${escaped}(--)?[ \\t]*(?:\\r?\\n|$)`, 'g'))) {
    convert(start, match.index, isPart)
    start = match.index + match[0].length
    isPart = !match[1]
    if (!isPart) break
  }
  convert(start, body.length, isPart)
  return Buffer.concat([...converted, body.subarray(copied)])
}

function textToUtf8(bytes: Buffer): Buffer {
  return isUtf8(bytes) ? bytes : Buffer.from(windows1252.decode(bytes))
}

// RFC 2045 6.8: lines of 76 characters at most.
export function base64Lines(bytes: Buffer): string {
  return bytes.toString('base64').replace(/.{76}(?=.)/g, '$&\r\n')
}

export function rfc5322Date(date: Date): string {
  return date.toUTCString().replace('GMT', '+0000')
}
