import { useEffect, useState } from 'react'
import { Inbox } from 'lucide-react'
import Badge from '../../../shared-features/frontend/components/Badge.jsx'
import Loader from '../../../shared-features/frontend/components/Loader.jsx'
import registrationFormService from '../services/registrationFormService.js'

function formatAnswerValue(answer) {
  if (answer.field_type_snapshot === 'CHECKBOX') {
    return answer.value_json === true || answer.value_text === 'true' ? 'Yes' : 'No'
  }
  if (answer.field_type_snapshot === 'MULTI_SELECT' && Array.isArray(answer.value_json)) {
    return answer.value_json.map((item) => item.option_label || item.option_value || item).join(', ')
  }
  if (
    (answer.field_type_snapshot === 'SELECT' || answer.field_type_snapshot === 'RADIO') &&
    answer.value_json?.option_label
  ) {
    return answer.value_json.option_label
  }
  if (answer.value_number !== null && answer.value_number !== undefined) {
    return String(answer.value_number)
  }
  if (answer.value_date) {
    return String(answer.value_date).slice(0, 10)
  }
  return answer.value_text || '—'
}

function RegistrationSubmissionsPanel({ eventId }) {
  const [registrations, setRegistrations] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    async function load() {
      setLoading(true)
      setError('')
      try {
        const data = await registrationFormService.listSubmissions(eventId)
        if (active) setRegistrations(data.registrations || [])
      } catch (err) {
        if (active) setError(err.message || 'Unable to load registration submissions.')
      } finally {
        if (active) setLoading(false)
      }
    }
    load()
    return () => {
      active = false
    }
  }, [eventId])

  if (loading) {
    return <Loader label="Loading submissions" />
  }

  if (error) {
    return (
      <div
        role="alert"
        className="rounded-md border border-danger/35 bg-danger/10 px-4 py-3 text-sm text-danger"
      >
        {error}
      </div>
    )
  }

  if (registrations.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-edge bg-surface-1/60 px-6 py-14 text-center">
        <div className="mb-3 grid size-12 place-items-center rounded-md border border-edge bg-surface-2 text-subtle">
          <Inbox size={22} />
        </div>
        <h3 className="font-display text-lg font-semibold text-ink">No submissions yet</h3>
        <p className="mt-1 max-w-md text-sm text-subtle">
          Submitted participant answers will appear here along with preserved field label and type
          snapshots.
        </p>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      {registrations.map((reg) => (
        <div
          key={reg.registration_id}
          className="rounded-lg border border-edge bg-surface-1 p-5"
        >
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-edge-subtle pb-4">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-display text-base font-semibold text-ink">
                  {reg.display_name_snapshot}
                </h3>
                <Badge variant="neutral">{reg.registration_number}</Badge>
                <Badge variant={reg.status === 'APPROVED' ? 'success' : 'warning'}>
                  {reg.status}
                </Badge>
              </div>
              <p className="mt-1 text-xs text-subtle">
                {reg.email_snapshot}
                {reg.phone_snapshot ? ` • ${reg.phone_snapshot}` : ''}
              </p>
            </div>
            <span className="font-mono text-xs text-subtle">
              {new Date(reg.registered_at).toLocaleString()}
            </span>
          </div>

          {reg.answers.length === 0 ? (
            <p className="pt-4 text-xs text-subtle">No dynamic answers recorded.</p>
          ) : (
            <dl className="grid gap-4 pt-4 sm:grid-cols-2">
              {reg.answers.map((answer) => {
                const labelChanged =
                  answer.current_label && answer.current_label !== answer.field_label_snapshot
                return (
                  <div
                    key={answer.answer_id}
                    className="rounded-sm border border-edge-subtle bg-surface-2/60 p-3"
                  >
                    <dt className="flex flex-wrap items-center gap-2 text-xs text-subtle">
                      <span className="font-medium text-muted">{answer.field_label_snapshot}</span>
                      <span className="font-mono text-[10px] uppercase text-faint">
                        {answer.field_type_snapshot}
                      </span>
                      {labelChanged && (
                        <Badge variant="info">Snapshot preserved</Badge>
                      )}
                    </dt>
                    <dd className="mt-1.5 text-sm text-ink">{formatAnswerValue(answer)}</dd>
                  </div>
                )
              })}
            </dl>
          )}
        </div>
      ))}
    </div>
  )
}

export default RegistrationSubmissionsPanel
