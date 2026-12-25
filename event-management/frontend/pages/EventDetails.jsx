import { useEffect, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import {
  ArrowLeft,
  Calendar,
  ClipboardList,
  ExternalLink,
  Inbox,
  LayoutDashboard,
  MapPin,
  Users,
} from 'lucide-react'
import Badge from '../../../shared-features/frontend/components/Badge.jsx'
import Button from '../../../shared-features/frontend/components/Button.jsx'
import Loader from '../../../shared-features/frontend/components/Loader.jsx'
import registrationFormService from '../services/registrationFormService.js'
import RegistrationFormBuilder from '../components/RegistrationFormBuilder.jsx'
import RegistrationSubmissionsPanel from '../components/RegistrationSubmissionsPanel.jsx'

const TABS = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'registration-form', label: 'Registration Form', icon: ClipboardList },
  { id: 'submissions', label: 'Submissions', icon: Inbox },
]

const STATUS_VARIANTS = {
  PUBLISHED: 'success',
  ACTIVE: 'success',
  OPEN: 'success',
  DRAFT: 'warning',
  CLOSED: 'neutral',
  CANCELLED: 'danger',
}

function EventDetails() {
  const { eventId } = useParams()
  const [searchParams, setSearchParams] = useSearchParams()
  const activeTab = TABS.some((t) => t.id === searchParams.get('tab'))
    ? searchParams.get('tab')
    : 'overview'

  const [event, setEvent] = useState(null)
  const [fieldCount, setFieldCount] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    async function init() {
      try {
        const data = await registrationFormService.getEvent(eventId)
        if (!active) return
        setEvent(data.event)
        setFieldCount(data.event?.field_count || 0)
        setError('')
      } catch (err) {
        if (active) setError(err.message || 'Unable to load event details.')
      } finally {
        if (active) setLoading(false)
      }
    }
    init()
    return () => {
      active = false
    }
  }, [eventId])

  const selectTab = (tabId) => {
    const next = new URLSearchParams(searchParams)
    next.set('tab', tabId)
    setSearchParams(next, { replace: true })
  }

  if (loading) {
    return <Loader label="Loading event details" />
  }

  if (error || !event) {
    return (
      <section className="mx-auto max-w-4xl space-y-4">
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
    <section className="mx-auto max-w-6xl space-y-6">
      <div className="space-y-3">
        <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs text-subtle">
          <Link to="/event-management" className="hover:text-ink">
            Event Management
          </Link>
          <span aria-hidden="true">/</span>
          <Link to="/events" className="hover:text-ink">
            Events
          </Link>
          <span aria-hidden="true">/</span>
          <span className="text-muted">{event.name}</span>
        </nav>

        <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="font-display text-3xl font-semibold text-ink">{event.name}</h1>
              <Badge variant={STATUS_VARIANTS[event.status] || 'neutral'} dot>
                {event.status}
              </Badge>
            </div>
            {event.description && (
              <p className="mt-1.5 max-w-2xl text-sm text-subtle">{event.description}</p>
            )}
          </div>
          <Button variant="secondary" size="sm" to={`/events/${eventId}/register`}>
            <ExternalLink size={14} /> Participant Form
          </Button>
        </header>
      </div>

      {/* Section Tabs */}
      <div
        role="tablist"
        aria-label="Event details sections"
        className="flex flex-wrap gap-1 border-b border-edge-subtle"
      >
        {TABS.map((tab) => {
          const Icon = tab.icon
          const selected = activeTab === tab.id
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={selected}
              onClick={() => selectTab(tab.id)}
              className={`-mb-px inline-flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-medium transition duration-fast ease-standard ${
                selected
                  ? 'border-brand-500 text-brand-300'
                  : 'border-transparent text-subtle hover:border-edge-strong hover:text-ink'
              }`}
            >
              <Icon size={15} />
              <span>{tab.label}</span>
              {tab.id === 'registration-form' && (
                <span className="rounded-full bg-surface-3 px-2 py-0.5 font-mono text-[10px] text-muted">
                  {fieldCount}
                </span>
              )}
              {tab.id === 'submissions' && (
                <span className="rounded-full bg-surface-3 px-2 py-0.5 font-mono text-[10px] text-muted">
                  {event.registration_count}
                </span>
              )}
            </button>
          )
        })}
      </div>

      {/* Tab Content */}
      {activeTab === 'overview' && (
        <div className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="rounded-lg border border-edge bg-surface-1 p-5">
              <p className="font-mono text-[11px] uppercase tracking-[0.08em] text-subtle">
                Configured Fields
              </p>
              <p className="mt-2 font-display text-3xl font-semibold text-ink">{fieldCount}</p>
              <button
                type="button"
                onClick={() => selectTab('registration-form')}
                className="mt-2 text-xs font-medium text-brand-400 hover:text-brand-300"
              >
                Manage Registration Form →
              </button>
            </div>
            <div className="rounded-lg border border-edge bg-surface-1 p-5">
              <p className="font-mono text-[11px] uppercase tracking-[0.08em] text-subtle">
                Registrations
              </p>
              <p className="mt-2 font-display text-3xl font-semibold text-ink">
                {event.registration_count}
              </p>
              <button
                type="button"
                onClick={() => selectTab('submissions')}
                className="mt-2 text-xs font-medium text-brand-400 hover:text-brand-300"
              >
                View Submissions →
              </button>
            </div>
            <div className="rounded-lg border border-edge bg-surface-1 p-5">
              <p className="font-mono text-[11px] uppercase tracking-[0.08em] text-subtle">
                Event Status
              </p>
              <p className="mt-2 font-display text-2xl font-semibold text-ink">{event.status}</p>
              <p className="mt-2 text-xs text-subtle">Event ID #{event.event_id}</p>
            </div>
          </div>

          <div className="rounded-lg border border-edge bg-surface-1 p-5 sm:p-6">
            <h2 className="font-display text-lg font-semibold text-ink">Event Metadata</h2>
            <dl className="mt-4 grid gap-4 sm:grid-cols-2">
              <div className="flex items-start gap-3">
                <MapPin size={16} className="mt-0.5 text-subtle" />
                <div>
                  <dt className="text-xs text-subtle">Venue</dt>
                  <dd className="text-sm text-ink">{event.venue || 'Not specified'}</dd>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <Calendar size={16} className="mt-0.5 text-subtle" />
                <div>
                  <dt className="text-xs text-subtle">Schedule</dt>
                  <dd className="text-sm text-ink">
                    {event.start_at ? new Date(event.start_at).toLocaleString() : 'TBD'}
                  </dd>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <Users size={16} className="mt-0.5 text-subtle" />
                <div>
                  <dt className="text-xs text-subtle">Organizer Reference</dt>
                  <dd className="text-sm text-ink">
                    {event.organizer_reference || 'Not specified'}
                  </dd>
                </div>
              </div>
            </dl>
          </div>
        </div>
      )}

      {activeTab === 'registration-form' && (
        <RegistrationFormBuilder
          eventId={eventId}
          onFieldsChange={(nextFields) => setFieldCount(nextFields.length)}
        />
      )}

      {activeTab === 'submissions' && <RegistrationSubmissionsPanel eventId={eventId} />}
    </section>
  )
}

export default EventDetails
