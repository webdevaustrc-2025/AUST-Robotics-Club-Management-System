import { useCallback, useEffect, useState } from 'react'
import { Award, CheckCircle2, Download, ExternalLink, RefreshCw, Sparkles, XCircle } from 'lucide-react'
import Badge from '../../../shared-features/frontend/components/Badge.jsx'
import Button from '../../../shared-features/frontend/components/Button.jsx'
import Loader from '../../../shared-features/frontend/components/Loader.jsx'
import Modal from '../../../shared-features/frontend/components/Modal.jsx'
import certificateService from '../services/certificateService.js'

const INPUT_CLASS =
  'w-full rounded-sm border border-edge bg-surface-1 px-3 py-2 text-sm text-ink placeholder:text-faint transition duration-fast ease-standard focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/70'

const ELIGIBILITY_TYPES = ['PARTICIPATION', 'COMPLETION', 'WINNER', 'MERIT', 'SPECIAL']
const CERTIFICATE_STATUSES = ['PENDING', 'ISSUED', 'AVAILABLE', 'DELIVERED', 'REVOKED']

const CERT_BADGE = {
  PENDING: 'warning',
  ISSUED: 'info',
  AVAILABLE: 'success',
  DELIVERED: 'success',
  REVOKED: 'danger',
}

function EligibilityModal({ isOpen, registration, onClose, onSave }) {
  const [segmentId, setSegmentId] = useState('')
  const [eligibilityType, setEligibilityType] = useState('PARTICIPATION')
  const [eligible, setEligible] = useState(true)
  const [reason, setReason] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setSaving(true)
    try {
      await onSave({
        registration_id: registration.registration_id,
        registration_segment_id: segmentId ? Number(segmentId) : null,
        eligibility_type: eligibilityType,
        eligible,
        reason: reason.trim() || null,
      })
      onClose()
    } catch (err) {
      setError(err.message || 'Unable to save eligibility decision.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal isOpen={isOpen} title={`Evaluate — ${registration.participant_name}`} onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div
            role="alert"
            className="rounded-sm border border-danger/35 bg-danger/10 px-3 py-2 text-xs text-danger"
          >
            {error}
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="elig-type" className="mb-1 block text-xs font-medium text-muted">
              Eligibility Type
            </label>
            <select
              id="elig-type"
              value={eligibilityType}
              onChange={(e) => setEligibilityType(e.target.value)}
              className={INPUT_CLASS}
            >
              {ELIGIBILITY_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="elig-segment" className="mb-1 block text-xs font-medium text-muted">
              Scope / Segment
            </label>
            <select
              id="elig-segment"
              value={segmentId}
              onChange={(e) => setSegmentId(e.target.value)}
              className={INPUT_CLASS}
            >
              <option value="">Whole Event</option>
              {(registration.segments || []).map((seg) => (
                <option key={seg.registration_segment_id} value={seg.registration_segment_id}>
                  {seg.segment_name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <label className="flex cursor-pointer items-center gap-2.5 rounded-sm border border-edge-subtle bg-surface-1 px-3 py-2.5 text-sm text-ink">
          <input
            type="checkbox"
            checked={eligible}
            onChange={(e) => setEligible(e.target.checked)}
            className="size-4 accent-brand-500"
          />
          <span>Eligible for certificate</span>
        </label>

        <div>
          <label htmlFor="elig-reason" className="mb-1 block text-xs font-medium text-muted">
            Reason / Notes
          </label>
          <textarea
            id="elig-reason"
            rows={3}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="e.g., Attended Day 1 & Workshop, or Placed 1st in Line Follower"
            className={`${INPUT_CLASS} resize-y`}
          />
        </div>

        <div className="flex items-center justify-end gap-3 border-t border-edge-subtle pt-4">
          <Button type="button" variant="ghost" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" loading={saving}>
            Save Decision
          </Button>
        </div>
      </form>
    </Modal>
  )
}

function CertificatesPanel({ eventId }) {
  const [view, setView] = useState('eligibility') // 'eligibility' | 'records'
  const [registrations, setRegistrations] = useState([])
  const [certificates, setCertificates] = useState([])
  const [loading, setLoading] = useState(true)
  const [evaluating, setEvaluating] = useState(false)
  const [busyId, setBusyId] = useState(null)
  const [error, setError] = useState('')
  const [feedback, setFeedback] = useState(null)
  const [activeReg, setActiveReg] = useState(null)

  const refresh = useCallback(async () => {
    try {
      const [eligData, certData] = await Promise.all([
        certificateService.getEligibilityOverview(eventId),
        certificateService.listCertificates(eventId),
      ])
      setRegistrations(eligData.registrations || [])
      setCertificates(certData.certificates || [])
      setError('')
    } catch (err) {
      setError(err.message || 'Unable to load certificate data.')
    } finally {
      setLoading(false)
    }
  }, [eventId])

  useEffect(() => {
    let active = true
    async function init() {
      try {
        const [eligData, certData] = await Promise.all([
          certificateService.getEligibilityOverview(eventId),
          certificateService.listCertificates(eventId),
        ])
        if (!active) return
        setRegistrations(eligData.registrations || [])
        setCertificates(certData.certificates || [])
        setError('')
      } catch (err) {
        if (active) setError(err.message || 'Unable to load certificate data.')
      } finally {
        if (active) setLoading(false)
      }
    }
    init()
    return () => {
      active = false
    }
  }, [eventId])

  const showToast = (type, message) => {
    setFeedback({ type, message })
    window.setTimeout(() => {
      setFeedback((prev) => (prev?.message === message ? null : prev))
    }, 4500)
  }

  const handleEvaluateAll = async () => {
    setEvaluating(true)
    try {
      const res = await certificateService.evaluateEligibility(eventId)
      showToast(
        'success',
        `Evaluated ${res.evaluated_count} eligibility entry/entries (${res.eligible_count} eligible).`,
      )
      await refresh()
    } catch (err) {
      showToast('danger', err.message || 'Automatic evaluation failed.')
    } finally {
      setEvaluating(false)
    }
  }

  const handleSaveEligibility = async (payload) => {
    await certificateService.saveEligibility(eventId, payload)
    showToast('success', 'Eligibility decision saved.')
    await refresh()
  }

  const handleIssueCertificate = async (eligibility) => {
    setBusyId(`elig-${eligibility.eligibility_id}`)
    try {
      const res = await certificateService.issueCertificate(eventId, {
        eligibility_id: eligibility.eligibility_id,
        status: 'AVAILABLE',
      })
      showToast('success', `Certificate ${res.certificate?.certificate_number} created with snapshots.`)
      await refresh()
    } catch (err) {
      showToast('danger', err.message || 'Unable to create certificate record.')
    } finally {
      setBusyId(null)
    }
  }

  const handleCertificateStatus = async (cert, status) => {
    setBusyId(`cert-${cert.certificate_id}`)
    try {
      await certificateService.setCertificateStatus(eventId, cert.certificate_id, status)
      showToast('success', `${cert.certificate_number} marked ${status}.`)
      await refresh()
    } catch (err) {
      showToast('danger', err.message || 'Unable to update certificate status.')
    } finally {
      setBusyId(null)
    }
  }

  const handleDownloadAdapter = async (cert) => {
    try {
      const info = await certificateService.getCertificateDownload(eventId, cert.certificate_id)
      showToast(info.download_ready ? 'success' : 'info', info.message)
    } catch (err) {
      showToast('danger', err.message || 'Unable to check download status.')
    }
  }

  if (loading) {
    return <Loader label="Loading certificates & eligibility" />
  }

  const totalEligible = registrations.reduce(
    (sum, r) => sum + (r.eligibilities || []).filter((e) => e.eligible).length,
    0,
  )

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-4 rounded-lg border border-edge bg-surface-1 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="inline-flex rounded-sm border border-edge bg-surface-2 p-1">
          <button
            type="button"
            onClick={() => setView('eligibility')}
            className={`rounded-sm px-3 py-1.5 text-xs font-medium transition duration-fast ease-standard ${
              view === 'eligibility'
                ? 'bg-brand-500/20 text-brand-300'
                : 'text-subtle hover:text-ink'
            }`}
          >
            Eligibility ({totalEligible} eligible)
          </button>
          <button
            type="button"
            onClick={() => setView('records')}
            className={`rounded-sm px-3 py-1.5 text-xs font-medium transition duration-fast ease-standard ${
              view === 'records'
                ? 'bg-brand-500/20 text-brand-300'
                : 'text-subtle hover:text-ink'
            }`}
          >
            Certificates ({certificates.length})
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="secondary" size="sm" to={`/events/${eventId}/portal`}>
            <ExternalLink size={14} /> Participant Portal
          </Button>
          <Button size="sm" loading={evaluating} onClick={handleEvaluateAll}>
            <Sparkles size={14} /> Auto-Evaluate Eligibility
          </Button>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-md border border-danger/35 bg-danger/10 px-4 py-3 text-sm text-danger"
        >
          {error}
        </div>
      )}

      {feedback && (
        <div
          role="status"
          className={`rounded-md border px-4 py-2.5 text-sm ${
            feedback.type === 'danger'
              ? 'border-danger/35 bg-danger/10 text-danger'
              : feedback.type === 'info'
                ? 'border-info/35 bg-info/10 text-info'
                : 'border-brand-500/35 bg-brand-500/10 text-brand-300'
          }`}
        >
          {feedback.message}
        </div>
      )}

      {view === 'eligibility' ? (
        registrations.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-edge bg-surface-1/60 px-6 py-14 text-center">
            <Award size={26} className="mb-3 text-subtle" />
            <h3 className="font-display text-lg font-semibold text-ink">No registrations yet</h3>
            <p className="mt-1 max-w-md text-sm text-subtle">
              Once participants register for this event, evaluate their eligibility and issue
              certificate records here.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {registrations.map((reg) => (
              <div
                key={reg.registration_id}
                className="space-y-3 rounded-lg border border-edge bg-surface-1 p-4"
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-medium text-ink">{reg.participant_name}</h3>
                      <Badge variant="neutral">{reg.registration_number}</Badge>
                      <Badge variant={reg.registration_status === 'APPROVED' ? 'success' : 'warning'}>
                        {reg.registration_status}
                      </Badge>
                    </div>
                    <p className="mt-1 text-xs text-subtle">
                      {reg.participant_email} • Attended {reg.attended_sessions_count}/
                      {reg.total_sessions_count} session(s)
                    </p>
                  </div>

                  <Button variant="secondary" size="sm" onClick={() => setActiveReg(reg)}>
                    <RefreshCw size={13} /> Evaluate
                  </Button>
                </div>

                {(reg.eligibilities || []).length === 0 ? (
                  <p className="text-xs text-faint">Not evaluated yet.</p>
                ) : (
                  <div className="space-y-2 border-t border-edge-subtle pt-3">
                    {reg.eligibilities.map((el) => (
                      <div
                        key={el.eligibility_id}
                        className="flex flex-col gap-3 rounded-sm border border-edge-subtle bg-surface-2/60 p-3 sm:flex-row sm:items-center sm:justify-between"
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
                            {el.certificate_number && (
                              <Badge variant={CERT_BADGE[el.certificate_status] || 'neutral'}>
                                {el.certificate_number}
                              </Badge>
                            )}
                          </div>
                          {el.reason && <p className="text-xs text-subtle">{el.reason}</p>}
                        </div>

                        {el.eligible && !el.certificate_id && (
                          <Button
                            size="sm"
                            loading={busyId === `elig-${el.eligibility_id}`}
                            onClick={() => handleIssueCertificate(el)}
                          >
                            <Award size={14} /> Issue Certificate
                          </Button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        )
      ) : certificates.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-edge bg-surface-1/60 px-6 py-14 text-center">
          <Award size={26} className="mb-3 text-subtle" />
          <h3 className="font-display text-lg font-semibold text-ink">
            No certificate records created
          </h3>
          <p className="mt-1 max-w-md text-sm text-subtle">
            Switch to the Eligibility tab to issue certificate business records for eligible
            participants.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {certificates.map((cert) => {
            const nameChanged =
              cert.current_participant_name &&
              cert.current_participant_name !== cert.recipient_name_snapshot
            const eventChanged =
              cert.current_event_name && cert.current_event_name !== cert.event_name_snapshot
            const isBusy = busyId === `cert-${cert.certificate_id}`

            return (
              <div
                key={cert.certificate_id}
                className="flex flex-col gap-4 rounded-lg border border-edge bg-surface-1 p-5 sm:flex-row sm:items-start sm:justify-between"
              >
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-display text-base font-semibold text-ink">
                      {cert.recipient_name_snapshot}
                    </h3>
                    <code className="rounded-sm bg-surface-3 px-2 py-0.5 font-mono text-[11px] text-brand-300">
                      {cert.certificate_number}
                    </code>
                    <Badge variant={CERT_BADGE[cert.status] || 'neutral'} dot>
                      {cert.status}
                    </Badge>
                    <Badge variant="info">{cert.eligibility_type}</Badge>
                    {(nameChanged || eventChanged) && (
                      <Badge variant="warning">Snapshot preserved</Badge>
                    )}
                  </div>

                  <p className="text-xs text-muted">
                    Event: <span className="text-ink">{cert.event_name_snapshot}</span>
                    {cert.segment_name_snapshot && (
                      <>
                        {' '}
                        • Segment: <span className="text-ink">{cert.segment_name_snapshot}</span>
                      </>
                    )}
                    {cert.position_snapshot && (
                      <>
                        {' '}
                        • Position: <span className="text-brand-300">{cert.position_snapshot}</span>
                      </>
                    )}
                  </p>

                  <p className="text-xs text-subtle">
                    {cert.issued_at ? `Issued ${new Date(cert.issued_at).toLocaleString()}` : 'Pending issue'}
                    {cert.available_at ? ` • Available ${new Date(cert.available_at).toLocaleString()}` : ''}
                    {cert.download?.adapter_status === 'PENDING_SHARED_RENDERER' &&
                      ' • PDF rendering pending Shared/Core integration'}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 self-end sm:self-start">
                  <select
                    aria-label={`Status for ${cert.certificate_number}`}
                    value={cert.status}
                    disabled={isBusy}
                    onChange={(e) => handleCertificateStatus(cert, e.target.value)}
                    className="h-9 rounded-sm border border-edge bg-surface-2 px-2.5 text-xs text-ink focus:border-brand-500 focus:outline-none"
                  >
                    {CERTIFICATE_STATUSES.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                  <Button variant="secondary" size="sm" onClick={() => handleDownloadAdapter(cert)}>
                    <Download size={13} /> Download
                  </Button>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {activeReg && (
        <EligibilityModal
          key={`elig-${activeReg.registration_id}`}
          isOpen={Boolean(activeReg)}
          registration={activeReg}
          onClose={() => setActiveReg(null)}
          onSave={handleSaveEligibility}
        />
      )}
    </div>
  )
}

export default CertificatesPanel
