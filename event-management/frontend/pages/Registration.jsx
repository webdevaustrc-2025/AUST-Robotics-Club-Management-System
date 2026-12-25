import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, Calendar, CheckCircle2, MapPin } from 'lucide-react'
import Badge from '../../../shared-features/frontend/components/Badge.jsx'
import Button from '../../../shared-features/frontend/components/Button.jsx'
import Loader from '../../../shared-features/frontend/components/Loader.jsx'
import DynamicRegistrationForm from '../components/DynamicRegistrationForm.jsx'
import registrationFormService from '../services/registrationFormService.js'

function Registration() {
  const { eventId } = useParams()
  const [event, setEvent] = useState(null)
  const [fields, setFields] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [confirmation, setConfirmation] = useState(null)

  useEffect(() => {
    let active = true
    async function load() {
      setLoading(true)
      setError('')
      try {
        const data = await registrationFormService.getPublicForm(eventId)
        if (active) {
          setEvent(data.event)
          setFields(data.fields || [])
        }
      } catch (err) {
        if (active) setError(err.message || 'Unable to load registration form.')
      } finally {
        if (active) setLoading(false)
      }
    }
    load()
    return () => {
      active = false
    }
  }, [eventId])

  const handleSubmit = async (payload) => {
    setSubmitting(true)
    try {
      const result = await registrationFormService.submitRegistration(eventId, payload)
      setConfirmation(result)
    } finally {
      setSubmitting(false)
    }
  }

  if (loading) {
    return <Loader label="Loading registration form" />
  }

  if (error || !event) {
    return (
      <section className="mx-auto max-w-3xl space-y-4">
        <Link
          to="/events"
          className="inline-flex items-center gap-1.5 text-sm text-subtle hover:text-ink"
        >
          <ArrowLeft size={15} /> Back to Events
        </Link>
        <div
          role="alert"
          className="rounded-md border border-danger/35 bg-danger/10 px-4 py-3 text-sm text-danger"
        >
          {error || 'Event not found.'}
        </div>
      </section>
    )
  }

  return (
    <section className="mx-auto max-w-3xl space-y-6">
      <div className="space-y-3">
        <Link
          to={`/events/${eventId}?tab=registration-form`}
          className="inline-flex items-center gap-1.5 text-xs text-subtle hover:text-ink"
        >
          <ArrowLeft size={14} /> Back to Event Details
        </Link>

        <header className="rounded-lg border border-edge bg-surface-1 p-5 sm:p-6">
          <div className="flex flex-wrap items-center gap-2.5">
            <p className="font-mono text-xs uppercase tracking-[0.12em] text-brand-400">
              Event Registration
            </p>
            <Badge variant={event.status === 'DRAFT' ? 'warning' : 'success'} dot>
              {event.status}
            </Badge>
          </div>
          <h1 className="mt-2 font-display text-3xl font-semibold text-ink">{event.name}</h1>
          {event.description && <p className="mt-2 text-sm text-muted">{event.description}</p>}
          <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-xs text-subtle">
            {event.venue && (
              <span className="inline-flex items-center gap-1.5">
                <MapPin size={13} /> {event.venue}
              </span>
            )}
            {event.start_at && (
              <span className="inline-flex items-center gap-1.5">
                <Calendar size={13} /> {new Date(event.start_at).toLocaleString()}
              </span>
            )}
          </div>
        </header>
      </div>

      {confirmation ? (
        <div className="space-y-4 rounded-lg border border-brand-500/40 bg-brand-500/10 p-6">
          <div className="flex items-start gap-3">
            <CheckCircle2 size={24} className="mt-0.5 shrink-0 text-brand-400" />
            <div>
              <h2 className="font-display text-xl font-semibold text-ink">
                Registration Submitted
              </h2>
              <p className="mt-1 text-sm text-muted">
                Thank you, <strong className="text-ink">{confirmation.participant?.display_name_snapshot}</strong>. Your registration and answers have been saved.
              </p>
            </div>
          </div>
          <div className="rounded-sm border border-edge bg-surface-1 px-4 py-3 text-sm">
            <span className="text-subtle">Registration Number: </span>
            <code className="font-mono font-semibold text-brand-300">
              {confirmation.registration?.registration_number}
            </code>
          </div>
          <div className="flex flex-wrap gap-3">
            <Button variant="secondary" size="sm" onClick={() => setConfirmation(null)}>
              Register Another Participant
            </Button>
            <Button size="sm" to={`/events/${eventId}?tab=submissions`}>
              View Submissions
            </Button>
          </div>
        </div>
      ) : (
        <DynamicRegistrationForm
          fields={fields}
          onSubmit={handleSubmit}
          submitting={submitting}
        />
      )}
    </section>
  )
}

export default Registration
