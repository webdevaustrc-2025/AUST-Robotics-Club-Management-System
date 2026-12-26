import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  Award,
  Calendar,
  CheckCircle2,
  Download,
  MapPin,
  Search,
  XCircle,
} from 'lucide-react'
import Badge from '../../../shared-features/frontend/components/Badge.jsx'
import Button from '../../../shared-features/frontend/components/Button.jsx'
import Loader from '../../../shared-features/frontend/components/Loader.jsx'
import registrationFormService from '../services/registrationFormService.js'
import certificateService from '../services/certificateService.js'

const CERT_BADGE = {
  PENDING: 'warning',
  ISSUED: 'info',
  AVAILABLE: 'success',
  DELIVERED: 'success',
  REVOKED: 'danger',
}

function ParticipantPortal() {
  const { eventId } = useParams()
  const [event, setEvent] = useState(null)
  const [query, setQuery] = useState('')
  const [result, setResult] = useState(null)
  const [loadingEvent, setLoadingEvent] = useState(true)
  const [searching, setSearching] = useState(false)
  const [error, setError] = useState('')
  const [downloadMessage, setDownloadMessage] = useState(null)

  useEffect(() => {
    let active = true
    async function load() {
      try {
        const data = await registrationFormService.getEvent(eventId)
        if (active) setEvent(data.event)
      } catch (err) {
        if (active) setError(err.message || 'Unable to load event.')
      } finally {
        if (active) setLoadingEvent(false)
      }
    }
    load()
    return () => {
      active = false
    }
  }, [eventId])

  const handleLookup = async (e) => {
    e.preventDefault()
    setError('')
    setDownloadMessage(null)
    if (!query.trim()) {
      setError('Enter your registration number or registered email address.')
      return
    }
    setSearching(true)
    try {
      const data = await certificateService.getPortalCertificates(eventId, query.trim())
      setResult(data)
    } catch (err) {
      setResult(null)
      setError(err.message || 'No matching registration found.')
    } finally {
      setSearching(false)
    }
  }

  const handleDownload = async (cert) => {
    try {
      const info = await certificateService.getCertificateDownload(eventId, cert.certificate_id)
      setDownloadMessage({
        certId: cert.certificate_id,
        type: info.download_ready ? 'success' : 'info',
        text: info.message,
      })
    } catch (err) {
      setDownloadMessage({
        certId: cert.certificate_id,
        type: 'danger',
        text: err.message || 'Unable to check download availability.',
      })
    }
  }

  if (loadingEvent) {
    return <Loader label="Loading participant portal" />
  }

  return (
    <section className="mx-auto max-w-4xl space-y-6">
      <div className="space-y-3">
        <Link
          to={`/events/${eventId}`}
          className="inline-flex items-center gap-1.5 text-xs text-subtle hover:text-ink"
        >
          <ArrowLeft size={14} /> Back to Event Details
        </Link>

        <header className="rounded-lg border border-edge bg-surface-1 p-5 sm:p-6">
          <p className="font-mono text-xs uppercase tracking-[0.12em] text-brand-400">
            Participant Portal
          </p>
          <h1 className="mt-1 font-display text-3xl font-semibold text-ink">
            {event?.name || 'Event Portal'}
          </h1>
          <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-xs text-subtle">
            {event?.venue && (
              <span className="inline-flex items-center gap-1.5">
                <MapPin size={13} /> {event.venue}
              </span>
            )}
            {event?.start_at && (
              <span className="inline-flex items-center gap-1.5">
                <Calendar size={13} /> {new Date(event.start_at).toLocaleString()}
              </span>
            )}
          </div>
        </header>
      </div>

      {/* Lookup Form */}
      <form
        onSubmit={handleLookup}
        className="flex flex-col gap-3 rounded-lg border border-edge bg-surface-1 p-5 sm:flex-row sm:items-end"
      >
        <div className="flex-1">
          <label htmlFor="portal-lookup" className="mb-1.5 block text-sm font-medium text-ink">
            Check Registration &amp; Certificate Availability
          </label>
          <div className="relative">
            <Search
              size={15}
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-faint"
              aria-hidden="true"
            />
            <input
              id="portal-lookup"
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Registration number (e.g., REG-...) or email address"
              className="w-full rounded-sm border border-edge bg-surface-2 py-2.5 pl-10 pr-3.5 text-sm text-ink placeholder:text-faint focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/70"
            />
          </div>
        </div>
        <Button type="submit" loading={searching}>
          Look Up
        </Button>
      </form>

      {error && (
        <div
          role="alert"
          className="rounded-md border border-danger/35 bg-danger/10 px-4 py-3 text-sm text-danger"
        >
          {error}
        </div>
      )}

      {result && (
        <div className="space-y-5">
          {/* Registration summary */}
          <div className="rounded-lg border border-edge bg-surface-1 p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="font-display text-xl font-semibold text-ink">
                  {result.registration.display_name_snapshot}
                </h2>
                <p className="mt-1 text-xs text-subtle">{result.registration.email_snapshot}</p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="neutral">{result.registration.registration_number}</Badge>
                <Badge
                  variant={result.registration.registration_status === 'APPROVED' ? 'success' : 'warning'}
                  dot
                >
                  {result.registration.registration_status}
                </Badge>
              </div>
            </div>
          </div>

          {/* Eligibility status */}
          <div className="space-y-3 rounded-lg border border-edge bg-surface-1 p-5">
            <h3 className="font-display text-base font-semibold text-ink">
              Certificate Eligibility
            </h3>
            {result.eligibilities.length === 0 ? (
              <p className="text-sm text-subtle">
                Eligibility has not been evaluated for your registration yet.
              </p>
            ) : (
              <div className="space-y-2">
                {result.eligibilities.map((el) => (
                  <div
                    key={el.eligibility_id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-sm border border-edge-subtle bg-surface-2/60 p-3"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant={el.eligible ? 'success' : 'danger'}>
                          {el.eligible ? (
                            <>
                              <CheckCircle2 size={11} /> Eligible
                            </>
                          ) : (
                            <>
                              <XCircle size={11} /> Not Eligible
                            </>
                          )}
                        </Badge>
                        <Badge variant="info">{el.eligibility_type}</Badge>
                        {el.segment_name && <Badge variant="neutral">{el.segment_name}</Badge>}
                      </div>
                      {el.reason && <p className="text-xs text-subtle">{el.reason}</p>}
                    </div>
                    <span className="font-mono text-[11px] text-faint">
                      {new Date(el.evaluated_at).toLocaleDateString()}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Certificates */}
          <div className="space-y-3 rounded-lg border border-edge bg-surface-1 p-5">
            <h3 className="font-display text-base font-semibold text-ink">Your Certificates</h3>
            {result.certificates.length === 0 ? (
              <div className="rounded-sm border border-dashed border-edge-subtle px-4 py-8 text-center">
                <Award size={22} className="mx-auto mb-2 text-subtle" />
                <p className="text-sm text-muted">No certificates have been issued yet.</p>
              </div>
            ) : (
              <div className="space-y-3">
                {result.certificates.map((cert) => (
                  <div
                    key={cert.certificate_id}
                    className="space-y-3 rounded-md border border-edge bg-surface-2/60 p-4"
                  >
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                      <div className="space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <h4 className="font-display text-base font-semibold text-ink">
                            {cert.recipient_name_snapshot}
                          </h4>
                          <Badge variant={CERT_BADGE[cert.status] || 'neutral'} dot>
                            {cert.status}
                          </Badge>
                          <Badge variant="info">{cert.eligibility_type}</Badge>
                        </div>
                        <p className="text-xs text-muted">
                          {cert.event_name_snapshot}
                          {cert.segment_name_snapshot ? ` • ${cert.segment_name_snapshot}` : ''}
                          {cert.position_snapshot ? ` • ${cert.position_snapshot}` : ''}
                        </p>
                        <code className="inline-block rounded-sm bg-surface-3 px-2 py-0.5 font-mono text-[11px] text-brand-300">
                          {cert.certificate_number}
                        </code>
                      </div>

                      <Button variant="secondary" size="sm" onClick={() => handleDownload(cert)}>
                        <Download size={14} /> Download
                      </Button>
                    </div>

                    {downloadMessage?.certId === cert.certificate_id && (
                      <div
                        role="status"
                        className={`rounded-sm border px-3 py-2 text-xs ${
                          downloadMessage.type === 'danger'
                            ? 'border-danger/35 bg-danger/10 text-danger'
                            : downloadMessage.type === 'info'
                              ? 'border-info/35 bg-info/10 text-info'
                              : 'border-brand-500/35 bg-brand-500/10 text-brand-300'
                        }`}
                      >
                        {downloadMessage.text}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  )
}

export default ParticipantPortal
