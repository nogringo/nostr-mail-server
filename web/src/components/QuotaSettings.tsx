import { type SubmitEvent, useState } from 'react'
import { useMessages } from '../i18n'
import { QUOTA_NAMES, type QuotaName, type Quotas } from '../lib/api'
import { describeError } from '../lib/errors'
import { Button, ErrorText } from './ui'

interface Props {
  quotas: Quotas
  onSave: (quotas: Quotas) => Promise<void>
}

// An empty field is no limit.
export default function QuotaSettings({ quotas, onSave }: Props) {
  const t = useMessages()
  const current = mapQuotas((name) => (quotas[name] === null ? '' : String(quotas[name])))
  const [values, setValues] = useState(current)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const changed = QUOTA_NAMES.some((name) => values[name].trim() !== current[name])

  async function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    setBusy(true)
    setError(null)
    try {
      await onSave(mapQuotas((name) => (values[name].trim() === '' ? null : Number(values[name]))))
    } catch (failure) {
      setError(describeError(failure, t.errors))
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit}>
      <h2 className="font-medium">{t.quotas.serverTitle}</h2>
      <p className="mt-1 text-muted text-sm">{t.quotas.serverNote}</p>
      <div className="mt-4 space-y-5">
        {QUOTA_NAMES.map((name) => (
          <div key={name}>
            <label htmlFor={`quota-${name}`} className="block text-sm">
              {t.quotas.names[name]}
            </label>
            <input
              id={`quota-${name}`}
              type="number"
              min={0}
              step={1}
              inputMode="numeric"
              placeholder={t.quotas.noLimit}
              value={values[name]}
              onChange={(event) => setValues({ ...values, [name]: event.target.value })}
              className="mt-1 w-36 rounded-md border border-rule bg-surface px-3 py-2 text-sm"
            />
            <p className="mt-1 max-w-xl text-muted text-sm">{t.quotas.notes[name]}</p>
          </div>
        ))}
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-4">
        <Button type="submit" variant="secondary" disabled={!changed || busy}>
          {busy ? t.common.saving : t.common.save}
        </Button>
        <ErrorText>{error}</ErrorText>
      </div>
    </form>
  )
}

function mapQuotas<T>(value: (name: QuotaName) => T): Record<QuotaName, T> {
  return Object.fromEntries(QUOTA_NAMES.map((name) => [name, value(name)])) as Record<QuotaName, T>
}
