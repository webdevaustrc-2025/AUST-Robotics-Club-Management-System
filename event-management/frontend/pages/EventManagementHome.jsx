import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowRight,
  Award,
  Calendar,
  ClipboardList,
  Layers,
  QrCode,
  Trophy,
  UserCheck,
} from 'lucide-react'
import Badge from '../../../shared-features/frontend/components/Badge.jsx'
import Button from '../../../shared-features/frontend/components/Button.jsx'
import Loader from '../../../shared-features/frontend/components/Loader.jsx'
import Reveal from '../../../shared-features/frontend/components/Reveal.jsx'
import registrationFormService from '../services/registrationFormService.js'

const CAPABILITIES = [
  {
    icon: ClipboardList,
    name: 'Registration',
    hint: 'Dynamic, per-event registration forms with validation and answer snapshots.',
    implemented: true,
    to: '/events',
    cta: 'Open Form Builder',
  },
  {
    icon: Layers,
    name: 'Event Segments',
    hint: 'Multiple competition categories per event.',
    implemented: false,
  },
  {
    icon: QrCode,
    name: 'QR Services',
    hint: 'One participant code for authorized services.',
    implemented: false,
  },
  {
    icon: UserCheck,
    name: 'Attendance',
    hint: 'Session check-in and check-out tracking.',
    implemented: false,
  },
  {
    icon: Trophy,
    name: 'Results',
    hint: 'Segment-wise scoring with revision history.',
    implemented: false,
  },
  {
    icon: Award,
    name: 'Certificates',
    hint: 'Eligibility and participant certificate issuing.',
    implemented: false,
  },
]

function EventManagementHome() {
  const [events, setEvents] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    async function load() {
      try {
        const data = await registrationFormService.listEvents()
        if (active) setEvents(data.events || [])
      } catch (err) {
        if (active) setError(err.message || 'Unable to load events from the backend API.')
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
    <div className="space-y-10">
      <header className="flex flex-wrap items-start justify-between gap-5 border-b border-edge-subtle pb-6">
        <div className="flex max-w-readable flex-col gap-3">
          <span className="font-mono text-xs uppercase tracking-[0.16em] text-brand-400">
            Event Management
          </span>
          <h1 className="text-3xl sm:text-4xl lg:text-[2.75rem]">
            Participant &amp; Event Operations
          </h1>
          <p className="text-[1.0625rem] text-muted">
            Manage events, configure dynamic per-event registration forms, preview questions, and
            inspect submitted participant answers.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Button to="/events">
            <Calendar size={16} /> View Events
          </Button>
        </div>
      </header>

      {/* Quick access to Events & Registration Form Builder */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-xl">Events &amp; Registration Forms</h2>
            <p className="mt-1 text-sm text-subtle">
              Select an event to open <span className="text-muted">Event Details → Registration Form</span>.
            </p>
          </div>
          <Link
            to="/events"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-brand-400 transition duration-fast ease-standard hover:text-brand-300"
          >
            All events <ArrowRight size={14} />
          </Link>
        </div>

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
          <div className="rounded-lg border border-dashed border-edge bg-surface-1/60 px-6 py-10 text-center">
            <p className="font-display text-base font-medium text-ink">No events found</p>
            <p className="mt-1 text-sm text-subtle">
              Add an event in <code className="font-mono">evt_events</code> to configure its
              registration form.
            </p>
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {events.slice(0, 4).map((event) => (
              <div
                key={event.event_id}
                className="flex flex-col justify-between gap-4 rounded-md border border-edge bg-surface-1 p-5 transition duration-fast ease-standard hover:border-edge-strong"
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-3">
                    <h3 className="font-display text-lg font-semibold text-ink">{event.name}</h3>
                    <Badge variant={event.status === 'DRAFT' ? 'warning' : 'success'} dot>
                      {event.status}
                    </Badge>
                  </div>
                  <p className="text-xs text-subtle">
                    {event.field_count} field{event.field_count === 1 ? '' : 's'} ({event.active_field_count}{' '}
                    live) • {event.registration_count} submission
                    {event.registration_count === 1 ? '' : 's'}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 border-t border-edge-subtle pt-3">
                  <Button size="sm" to={`/events/${event.event_id}?tab=registration-form`}>
                    Registration Form <ArrowRight size={14} />
                  </Button>
                  <Button variant="secondary" size="sm" to={`/events/${event.event_id}`}>
                    Details
                  </Button>
                  <Button variant="ghost" size="sm" to={`/events/${event.event_id}/register`}>
                    Public Form
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Capabilities Grid */}
      <section>
        <h2 className="mb-2 text-xl">Module capabilities</h2>
        <p className="mb-6 text-sm text-subtle">
          Active features link directly to their workspace inside Event Management.
        </p>

        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {CAPABILITIES.map((feature, index) => {
            const Icon = feature.icon
            if (feature.implemented) {
              return (
                <Reveal
                  as="li"
                  key={feature.name}
                  delay={index * 40}
                  className="flex flex-col gap-3 rounded-md border border-brand-500/40 bg-surface-1 p-5 transition duration-fast ease-standard hover:border-brand-400 hover:bg-surface-2"
                >
                  <div className="flex items-center justify-between gap-3">
                    <span
                      className="grid size-10 place-items-center rounded-sm bg-brand-500/15 text-brand-400"
                      aria-hidden="true"
                    >
                      <Icon size={20} strokeWidth={1.6} />
                    </span>
                    <Badge variant="success" dot>
                      Active
                    </Badge>
                  </div>
                  <h3 className="text-[1.0625rem] text-ink">{feature.name}</h3>
                  <p className="text-sm text-subtle">{feature.hint}</p>
                  <Link
                    to={feature.to}
                    className="mt-auto inline-flex items-center gap-1.5 border-t border-edge-subtle pt-3 font-mono text-xs uppercase tracking-[0.1em] text-brand-400 hover:text-brand-300"
                  >
                    {feature.cta} <ArrowRight size={13} />
                  </Link>
                </Reveal>
              )
            }

            return (
              <Reveal
                as="li"
                key={feature.name}
                delay={index * 40}
                className="flex flex-col gap-3 rounded-md border border-edge-subtle bg-surface-1 p-5 hover:border-edge hover:bg-surface-2"
              >
                <span
                  className="grid size-10 place-items-center rounded-sm bg-brand-500/10 text-brand-400"
                  aria-hidden="true"
                >
                  <Icon size={20} strokeWidth={1.6} />
                </span>
                <h3 className="text-[1.0625rem]">{feature.name}</h3>
                <p className="text-sm text-subtle">{feature.hint}</p>
                <span className="mt-auto border-t border-edge-subtle pt-3 font-mono text-xs uppercase tracking-[0.1em] text-faint">
                  Not implemented
                </span>
              </Reveal>
            )
          })}
        </ul>
      </section>
    </div>
  )
}

export default EventManagementHome
