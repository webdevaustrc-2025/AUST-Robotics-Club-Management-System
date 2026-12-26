import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  ArrowRight,
  Calendar,
  CalendarClock,
  ClipboardList,
  MapPin,
  Plus,
  Users,
} from 'lucide-react'
import Badge from '../../../shared-features/frontend/components/Badge.jsx'
import Button from '../../../shared-features/frontend/components/Button.jsx'
import Loader from '../../../shared-features/frontend/components/Loader.jsx'
import registrationFormService from '../services/registrationFormService.js'
import eventOperationsService from '../services/eventOperationsService.js'
import EventEditorModal from '../components/EventEditorModal.jsx'

const STATUS_VARIANTS = {
  PUBLISHED: 'success',
  ACTIVE: 'success',
  OPEN: 'success',
  DRAFT: 'warning',
  CLOSED: 'neutral',
  COMPLETED: 'neutral',
  CANCELLED: 'danger',
}

function EventList() {
  const navigate = useNavigate()
  const [events, setEvents] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [createOpen, setCreateOpen] = useState(false)

  useEffect(() => {
    let active = true
    async function load() {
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

  const handleCreateEvent = async (payload) => {
    const res = await eventOperationsService.createEvent(payload)
    if (res?.event?.event_id) {
      navigate(`/events/${res.event.event_id}?tab=registration-form`)
    }
  }

  return (
    <section className="mx-auto max-w-6xl space-y-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-mono text-xs uppercase tracking-[0.12em] text-brand-400">
            Event Management
          </p>
          <h1 className="mt-1 font-display text-3xl font-semibold text-ink">Events</h1>
          <p className="mt-1 text-sm text-subtle">
            Create an event or open one to manage its registration form, sessions, staff, and
            attendance.
          </p>
        </div>
        <Button onClick={() => setCreateOpen(true)}>
          <Plus size={16} /> Create Event
        </Button>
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
            Create your first event to start configuring its registration form and sessions.
          </p>
          <Button className="mt-5" onClick={() => setCreateOpen(true)}>
            <Plus size={16} /> Create Event
          </Button>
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
                    <CalendarClock size={13} /> {event.session_count ?? 0} session
                    {(event.session_count ?? 0) === 1 ? '' : 's'}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Users size={13} /> {event.staff_count ?? 0} staff •{' '}
                    {event.registration_count} reg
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
                <Button variant="ghost" size="sm" to={`/events/${event.event_id}?tab=attendance`}>
                  Attendance
                </Button>
                <Button variant="ghost" size="sm" to={`/events/${event.event_id}?tab=certificates`}>
                  Certificates
                </Button>
              </div>
            </article>
          ))}
        </div>
      )}

      {createOpen && (
        <EventEditorModal
          key="list-create-event"
          isOpen={createOpen}
          onClose={() => setCreateOpen(false)}
          onSave={handleCreateEvent}
        />
      )}
    </section>
  )
}

export default EventList
