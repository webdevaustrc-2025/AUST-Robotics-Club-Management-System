import { useEffect, useState } from 'react'
import { ArrowRight, Calendar, ClipboardList, MapPin, Users } from 'lucide-react'
import Badge from '../../../shared-features/frontend/components/Badge.jsx'
import Button from '../../../shared-features/frontend/components/Button.jsx'
import Loader from '../../../shared-features/frontend/components/Loader.jsx'
import registrationFormService from '../services/registrationFormService.js'

const STATUS_VARIANTS = {
  PUBLISHED: 'success',
  ACTIVE: 'success',
  OPEN: 'success',
  DRAFT: 'warning',
  CLOSED: 'neutral',
  CANCELLED: 'danger',
}

function EventList() {
  const [events, setEvents] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    async function load() {
      setLoading(true)
      setError('')
      try {
        const data = await registrationFormService.listEvents()
        if (active) setEvents(data.events || [])
      } catch (err) {
        if (active) setError(err.message || 'Unable to load events.')
      } finally {
        if (active) setLoading(false)
      }
    }
    load()
    return () => {
      active = false
    }
  }, [])

  return (
    <section className="mx-auto max-w-6xl space-y-6">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-mono text-xs uppercase tracking-[0.12em] text-brand-400">
            Event Management
          </p>
          <h1 className="mt-1 font-display text-3xl font-semibold text-ink">Events</h1>
          <p className="mt-1 text-sm text-subtle">
            Open an event to configure its dynamic registration form, preview questions, and review
            submissions.
          </p>
        </div>
      </header>

      {loading ? (
        <Loader label="Loading events" />
      ) : error ? (
        <div
          role="alert"
          className="rounded-md border border-danger/35 bg-danger/10 px-4 py-3 text-sm text-danger"
        >
          {error}
        </div>
      ) : events.length === 0 ? (
        <div className="rounded-lg border border-dashed border-edge bg-surface-1/60 px-6 py-14 text-center">
          <p className="font-display text-lg font-medium text-ink">No events found</p>
          <p className="mt-1 text-sm text-subtle">
            Events created in <code className="font-mono">evt_events</code> will appear here.
          </p>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {events.map((event) => (
            <article
              key={event.event_id}
              className="flex flex-col justify-between gap-5 rounded-lg border border-edge bg-surface-1 p-5 transition duration-fast ease-standard hover:border-edge-strong"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="font-display text-xl font-semibold text-ink">{event.name}</h2>
                    {event.event_type && (
                      <p className="mt-0.5 text-xs uppercase tracking-wider text-subtle">
                        {event.event_type}
                      </p>
                    )}
                  </div>
                  <Badge variant={STATUS_VARIANTS[event.status] || 'neutral'} dot>
                    {event.status}
                  </Badge>
                </div>

                {event.description && (
                  <p className="line-clamp-2 text-sm text-muted">{event.description}</p>
                )}

                <div className="flex flex-wrap gap-x-4 gap-y-2 text-xs text-subtle">
                  {event.venue && (
                    <span className="inline-flex items-center gap-1.5">
                      <MapPin size={13} /> {event.venue}
                    </span>
                  )}
                  {event.start_at && (
                    <span className="inline-flex items-center gap-1.5">
                      <Calendar size={13} /> {new Date(event.start_at).toLocaleDateString()}
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1.5">
                    <ClipboardList size={13} /> {event.field_count} field
                    {event.field_count === 1 ? '' : 's'} ({event.active_field_count} live)
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Users size={13} /> {event.registration_count} registration
                    {event.registration_count === 1 ? '' : 's'}
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 border-t border-edge-subtle pt-4">
                <Button size="sm" to={`/events/${event.event_id}?tab=registration-form`}>
                  Registration Form <ArrowRight size={14} />
                </Button>
                <Button variant="secondary" size="sm" to={`/events/${event.event_id}`}>
                  Event Details
                </Button>
                <Button variant="ghost" size="sm" to={`/events/${event.event_id}/register`}>
                  Public Form
                </Button>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  )
}

export default EventList
