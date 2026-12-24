import { type ReactNode, type SubmitEvent, useId, useState } from 'react'
import { useMessages } from '../i18n'
import type { ServerSettings, SettingsChanges } from '../lib/api'
import { describeError } from '../lib/errors'
import { npubOf } from '../lib/format'
import { Button, ErrorText, FIELD, fieldError } from './ui'

const MEGABYTE = 1024 * 1024

interface Props {
  settings: ServerSettings
  onSave: (changes: SettingsChanges) => Promise<void>
}

// Each setting is keyed by its value, so that a save shows what the server stored.
export default function ServiceSettings({ settings, onSave }: Props) {
  const t = useMessages().settings
  const {
    maxReceivedMessageBytes,
    maxSentMessageBytes,
    maxBlobStorageBytes,
    blossomServers,
    indexerRelays,
    dnsblZones,
    requestWatchers,
    allowlistUrl,
  } = settings

  return (
    <div className="space-y-10">
      <SizeSetting
        key={`received ${maxReceivedMessageBytes}`}
        id="max-received-message"
        texts={t.receivedSize}
        maxMegabytes={1024}
        bytes={maxReceivedMessageBytes}
        onSave={(bytes) => onSave({ maxReceivedMessageBytes: bytes })}
      />
      <SizeSetting
        key={`sent ${maxSentMessageBytes}`}
        id="max-sent-message"
        texts={t.sentSize}
        maxMegabytes={1024}
        bytes={maxSentMessageBytes}
        onSave={(bytes) => onSave({ maxSentMessageBytes: bytes })}
      />
      <SizeSetting
        key={`storage ${maxBlobStorageBytes}`}
        id="blob-storage"
        texts={t.blobStorage}
        maxMegabytes={1024 * 1024}
        bytes={maxBlobStorageBytes}
        onSave={(bytes) => onSave({ maxBlobStorageBytes: bytes })}
      />
      <ListSetting
        key={`blossom ${blossomServers.join(' ')}`}
        id="blossom-servers"
        title={t.blossom.title}
        note={t.blossom.note}
        placeholder="https://"
        values={blossomServers}
        onSave={(urls) => onSave({ blossomServers: urls })}
      />
      <ListSetting
        key={`indexer ${indexerRelays.join(' ')}`}
        id="indexer-relays"
        title={t.indexerRelays.title}
        note={t.indexerRelays.note}
        placeholder="wss://"
        values={indexerRelays}
        onSave={(urls) => onSave({ indexerRelays: urls })}
      />
      <ListSetting
        key={`dnsbl ${dnsblZones.join(' ')}`}
        id="dnsbl-zones"
        title={t.dnsbl.title}
        note={t.dnsbl.note}
        placeholder="zen.dq.spamhaus.net"
        values={dnsblZones}
        onSave={(zones) => onSave({ dnsblZones: zones })}
      />
      <ListSetting
        key={`watchers ${requestWatchers.join(' ')}`}
        id="request-watchers"
        title={t.requestWatchers.title}
        note={t.requestWatchers.note}
        placeholder="npub1..."
        values={requestWatchers.map(npubOf)}
        onSave={(keys) => onSave({ requestWatchers: keys })}
      />
      <UrlSetting
        key={`allowlist ${allowlistUrl}`}
        id="allowlist"
        title={t.allowlist.title}
        note={t.allowlist.note}
        value={allowlistUrl}
        onSave={(url) => onSave({ allowlistUrl: url })}
      />
    </div>
  )
}

function SizeSetting({
  id,
  texts: t,
  maxMegabytes,
  bytes,
  onSave,
}: {
  id: string
  texts: { title: string; note: string; label: string; unit: string }
  maxMegabytes: number
  bytes: number
  onSave: (bytes: number) => Promise<void>
}) {
  const current = String(Math.round((bytes / MEGABYTE) * 100) / 100)
  const [megabytes, setMegabytes] = useState(current)

  return (
    <SettingForm
      title={t.title}
      note={t.note}
      changed={megabytes.trim() !== current && megabytes.trim() !== ''}
      onSave={() => onSave(Math.round(Number(megabytes) * MEGABYTE))}
    >
      {(field) => (
        <>
          <label htmlFor={id} className="sr-only">
            {t.label}
          </label>
          <div className="mt-3 flex items-baseline gap-2">
            <input
              id={id}
              type="number"
              min={1}
              max={maxMegabytes}
              step="any"
              {...field}
              value={megabytes}
              onChange={(event) => setMegabytes(event.target.value)}
              className={`${FIELD} w-28`}
            />
            <span className="text-muted text-sm">{t.unit}</span>
          </div>
        </>
      )}
    </SettingForm>
  )
}

function ListSetting({
  id,
  title,
  note,
  placeholder,
  values,
  onSave,
}: {
  id: string
  title: string
  note: string
  placeholder: string
  values: string[]
  onSave: (values: string[]) => Promise<void>
}) {
  const t = useMessages().settings
  const [text, setText] = useState(values.join('\n'))
  const entered = text
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)

  return (
    <SettingForm
      title={title}
      note={note}
      changed={entered.join('\n') !== values.join('\n')}
      onSave={() => onSave(entered)}
    >
      {(field) => (
        <>
          <label htmlFor={id} className="sr-only">
            {t.onePerLine(title)}
          </label>
          <textarea
            id={id}
            rows={Math.max(values.length, entered.length, 2) + 1}
            autoCapitalize="none"
            autoComplete="off"
            spellCheck={false}
            placeholder={placeholder}
            {...field}
            value={text}
            onChange={(event) => setText(event.target.value)}
            className={`${FIELD} mt-3 block w-full font-mono`}
          />
        </>
      )}
    </SettingForm>
  )
}

function UrlSetting({
  id,
  title,
  note,
  value,
  onSave,
}: {
  id: string
  title: string
  note: string
  value: string | null
  onSave: (value: string | null) => Promise<void>
}) {
  const [text, setText] = useState(value ?? '')
  const entered = text.trim() || null

  return (
    <SettingForm title={title} note={note} changed={entered !== value} onSave={() => onSave(entered)}>
      {(field) => (
        <>
          <label htmlFor={id} className="sr-only">
            {title}
          </label>
          <input
            id={id}
            inputMode="url"
            autoCapitalize="none"
            autoComplete="off"
            spellCheck={false}
            placeholder="https://"
            {...field}
            value={text}
            onChange={(event) => setText(event.target.value)}
            className={`${FIELD} mt-3 block w-full font-mono`}
          />
        </>
      )}
    </SettingForm>
  )
}

function SettingForm({
  title,
  note,
  changed,
  onSave,
  children,
}: {
  title: string
  note: string
  changed: boolean
  onSave: () => Promise<void>
  children: (field: ReturnType<typeof fieldError>) => ReactNode
}) {
  const t = useMessages()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const errorId = useId()

  async function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    setBusy(true)
    setError(null)
    try {
      await onSave()
    } catch (failure) {
      setError(describeError(failure, t.errors))
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit}>
      <h2 className="font-medium">{title}</h2>
      <p className="mt-1 text-muted text-sm">{note}</p>
      {children(fieldError(error, errorId))}
      <div className="mt-3 flex flex-wrap items-center gap-4">
        <Button type="submit" variant="secondary" disabled={!changed || busy}>
          {busy ? t.common.saving : t.common.save}
        </Button>
        <ErrorText id={errorId}>{error}</ErrorText>
      </div>
    </form>
  )
}
