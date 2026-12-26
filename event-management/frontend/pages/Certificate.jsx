import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import Loader from '../../../shared-features/frontend/components/Loader.jsx'
import registrationFormService from '../services/registrationFormService.js'
import CertificatesPanel from '../components/CertificatesPanel.jsx'

function Certificate() {
  const { eventId } = useParams()
  const [event, setEvent] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    async function load() {
      try {
        const data = await registrationFormService.getEvent(eventId)
        if (active) setEvent(data.event)
      } catch (err) {
        if (active) setError(err.message || 'Unable to load event.')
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
    return <Loader label="Loading certificate workspace" />
  }

  return (
    <section className="mx-auto max-w-6xl space-y-6">
      <header className="space-y-2">
        <Link
          to={`/events/${eventId}`}
          className="inline-flex items-center gap-1.5 text-xs text-subtle hover:text-ink"
        >
          <ArrowLeft size={14} /> Back to {event?.name || 'Event Details'}
        </Link>
        <p className="font-mono text-xs uppercase tracking-[0.12em] text-brand-400">
          Certificates &amp; Eligibility
        </p>
        <h1 className="font-display text-3xl font-semibold text-ink">
          {event?.name || 'Event'} — Certificates
        </h1>
      </header>

      {error ? (
        <div
          role="alert"
          className="rounded-md border border-danger/35 bg-danger/10 px-4 py-3 text-sm text-danger"
        >
          {error}
        </div>
      ) : (
        <CertificatesPanel eventId={eventId} />
      )}
    </section>
  )
}

export default Certificate
