import { useEffect, useMemo, useState } from 'react'
import { CheckCircle2, Clock, FileText, Inbox, RefreshCw, Search, XCircle } from 'lucide-react'
import Badge from '../../../shared-features/frontend/components/Badge.jsx'
import Button from '../../../shared-features/frontend/components/Button.jsx'
import Loader from '../../../shared-features/frontend/components/Loader.jsx'
import Modal from '../../../shared-features/frontend/components/Modal.jsx'
import apiClient from '../../../shared-features/frontend/services/apiClient.js'
import { getFormTypeLabel } from '../components/builder/formDefinition.js'

const STATUS_OPTIONS = ['ALL', 'SUBMITTED', 'UNDER_REVIEW', 'ACCEPTED', 'REJECTED', 'DRAFT', 'WITHDRAWN']

const STATUS_META = {
  SUBMITTED: { badge: 'info', label: 'Submitted', icon: Inbox },
  DRAFT: { badge: 'neutral', label: 'Draft', icon: FileText },
  UNDER_REVIEW: { badge: 'warning', label: 'Under review', icon: Clock },
  ACCEPTED: { badge: 'success', label: 'Accepted', icon: CheckCircle2 },
  REJECTED: { badge: 'danger', label: 'Rejected', icon: XCircle },
  WITHDRAWN: { badge: 'neutral', label: 'Withdrawn', icon: FileText },
}

function meta(status) {
  return STATUS_META[status] || { badge: 'neutral', label: status || '—', icon: FileText }
}

function fmt(iso) {
  if (!iso) return '—'
  return new Date(iso).toLocaleString('en-GB', {
    day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit',
  })
}

function valueText(answer) {
  const { field_type, value_text, value_number, value_date, value_json, options, file_name } = answer
  if (field_type === 'select') return options?.[0] || value_text || '—'
  if (field_type === 'multi-select') return options?.length ? options.join(', ') : (Array.isArray(value_json) ? value_json.join(', ') : '—')
  if (field_type === 'checkbox') return value_json === true ? 'Yes' : 'No'
  if (field_type === 'number') return value_number != null ? String(value_number) : '—'
  if (field_type === 'date') return value_date || '—'
  if (field_type === 'file') return file_name || (answer.file_id ? 'Attached file' : '—')
  return value_text || (value_json != null ? String(value_json) : '') || '—'
}

async function fetchJson(promise) {
  const { data } = await promise
  return data
}

export default function ApplicationReview() {
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [status, setStatus] = useState('ALL')
  const [q, setQ] = useState('')
  const [selectedId, setSelectedId] = useState(null)
  const [detail, setDetail] = useState(null)
  const [detailLoading, setDetailLoading] = useState(false)
  const [detailError, setDetailError] = useState(null)
  const [actionOpen, setActionOpen] = useState(false)
  const [actionStatus, setActionStatus] = useState('UNDER_REVIEW')
  const [actionRemarks, setActionRemarks] = useState('')
  const [saving, setSaving] = useState(false)
  const [toast, setToast] = useState(null)

  const load = async (opts = {}) => {
    const nextStatus = opts.status ?? status
    const nextQ = opts.q ?? q
    setLoading(true)
    setError(null)
    try {
      const params = {}
      if (nextStatus !== 'ALL') params.status = nextStatus
      if (String(nextQ).trim()) params.q = String(nextQ).trim()
      const data = await fetchJson(apiClient.get('/administration/applications', { params }))
      setItems(data || [])
    } catch (e) {
      setError(e?.message || 'Failed to load applications.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    let active = true
    ;(async () => {
      setLoading(true)
      setError(null)
      try {
        const data = await fetchJson(apiClient.get('/administration/applications'))
        if (active) setItems(data || [])
      } catch (e) {
        if (active) setError(e?.message || 'Failed to load applications.')
      } finally {
        if (active) setLoading(false)
      }
    })()
    return () => { active = false }
  }, [])

  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => setToast(null), 3000)
    return () => clearTimeout(t)
  }, [toast])

  const filteredLocal = useMemo(() => items, [items])

  const openDetail = async (id) => {
    setSelectedId(id)
    setDetail(null)
    setDetailError(null)
    setDetailLoading(true)
    try {
      const data = await fetchJson(apiClient.get(`/administration/applications/${id}`))
      setDetail(data)
      setActionStatus(data?.submission?.status && data.submission.status !== 'DRAFT' ? (data.submission.status === 'SUBMITTED' ? 'UNDER_REVIEW' : data.submission.status) : 'UNDER_REVIEW')
      setActionRemarks('')
    } catch (e) {
      setDetailError(e?.message || 'Failed to load application.')
    } finally {
      setDetailLoading(false)
    }
  }

  const submitReview = async (e) => {
    e.preventDefault()
    if (!selectedId || saving) return
    setSaving(true)
    try {
      const data = await fetchJson(apiClient.post(`/administration/applications/${selectedId}/review`, {
        selection_status: actionStatus,
        remarks: actionRemarks,
      }))
      setDetail(data)
      setItems((prev) => prev.map((it) => it.submission_id === selectedId ? { ...it, status: data.submission.status, reviewed_at: data.submission.reviewed_at, latest_review_status: data.submission.status } : it))
      setActionOpen(false)
      setActionRemarks('')
      setToast('Review saved and status history recorded.')
    } catch (e2) {
      setDetailError(e2?.message || 'Failed to save review.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className="space-y-5 animate-page-enter">
      {toast && (
        <div className="fixed bottom-6 right-6 z-70 rounded-md border border-brand-500/40 bg-surface-2/95 px-4 py-3 text-xs text-ink shadow-lg">
          {toast}
        </div>
      )}

      <header className="flex flex-wrap items-start justify-between gap-4 border-b border-edge pb-5">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5">
            <div className="grid size-8 place-items-center rounded-sm border border-brand-500/30 bg-surface-2 text-brand-400">
              <Inbox className="size-4.5" />
            </div>
            <h1 className="font-display text-2xl font-bold tracking-tight text-ink">Application Review</h1>
          </div>
          <p className="max-w-2xl text-xs text-subtle">
            Review form submissions, record decisions, and keep a full status history. Uses the approved <code className="font-mono text-[10px]">adm_form_submissions</code>, <code className="font-mono text-[10px]">adm_application_reviews</code>, and <code className="font-mono text-[10px]">adm_application_status_history</code> tables.
          </p>
        </div>
        <Button variant="secondary" size="sm" onClick={load} loading={loading} className="text-xs">
          <RefreshCw className="size-3.5" aria-hidden="true" />
          <span>Refresh</span>
        </Button>
      </header>

      <div className="flex flex-wrap items-center gap-2 rounded-md border border-edge bg-surface-1 p-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-faint" aria-hidden="true" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') load() }}
            placeholder="Search name, email, submission, form..."
            className="h-8 w-full rounded-md border border-edge bg-surface-2 pl-9 pr-3 text-xs text-ink placeholder:text-faint outline-none focus:border-brand-400 sm:w-72"
          />
        </div>
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className="h-8 rounded-md border border-edge bg-surface-2 px-2.5 text-xs text-ink outline-none focus:border-brand-400"
        >
          {STATUS_OPTIONS.map((s) => <option key={s} value={s}>{s === 'ALL' ? 'All statuses' : s.replace('_', ' ')}</option>)}
        </select>
        <Button variant="secondary" size="sm" onClick={load} className="text-xs">Apply</Button>
      </div>

      {loading && <Loader label="Loading applications..." />}
      {!loading && error && (
        <div className="rounded-md border border-danger/30 bg-danger/10 p-4 text-sm text-danger">{error}</div>
      )}

      {!loading && !error && (
        <div className="overflow-hidden rounded-md border border-edge bg-surface-1">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left">
              <thead>
                <tr className="border-b border-edge-subtle text-[10px] uppercase tracking-[0.1em] text-faint">
                  <th className="px-4 py-2.5 font-normal">Submission</th>
                  <th className="px-4 py-2.5 font-normal">Applicant</th>
                  <th className="px-4 py-2.5 font-normal">Form</th>
                  <th className="px-4 py-2.5 font-normal">Status</th>
                  <th className="px-4 py-2.5 font-normal">Submitted</th>
                  <th className="px-4 py-2.5 font-normal"></th>
                </tr>
              </thead>
              <tbody>
                {filteredLocal.length === 0 ? (
                  <tr><td colSpan={6} className="px-4 py-12 text-center text-sm text-faint">No applications found.</td></tr>
                ) : filteredLocal.map((row) => {
                  const m = meta(row.status)
                  const Icon = m.icon
                  return (
                    <tr key={row.submission_id} className="border-b border-edge-subtle last:border-b-0 hover:bg-surface-2">
                      <td className="px-4 py-3 font-mono text-xs text-brand-300">{row.submission_number}</td>
                      <td className="px-4 py-3">
                        <p className="text-sm font-medium text-ink">{row.applicant_name_snapshot || '—'}</p>
                        <p className="text-[11px] text-faint">{row.applicant_email_snapshot || 'No email'}</p>
                      </td>
                      <td className="px-4 py-3">
                        <p className="text-sm text-ink">{row.form_name}</p>
                        <p className="text-[11px] text-faint">{getFormTypeLabel(row.form_type)}</p>
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant={m.badge} dot className="text-[10px]"><Icon className="size-3" aria-hidden="true" />{m.label}</Badge>
                      </td>
                      <td className="px-4 py-3 text-xs text-subtle whitespace-nowrap">{fmt(row.submitted_at)}</td>
                      <td className="px-4 py-3 text-right">
                        <Button variant="ghost" size="sm" className="text-[11px]" onClick={() => openDetail(row.submission_id)}>Review</Button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Modal
        open={selectedId != null}
        onClose={() => { if (!saving) { setSelectedId(null); setDetail(null); setActionOpen(false) } }}
        title={detail?.submission ? `Application ${detail.submission.submission_number}` : 'Application review'}
        description={detail?.submission ? `${detail.submission.form_name} • ${detail.submission.applicant_name_snapshot || 'Applicant'}` : undefined}
        className="max-w-4xl"
      >
        {detailLoading && <Loader label="Loading application..." />}
        {!detailLoading && detailError && <div className="rounded-md border border-danger/30 bg-danger/10 p-3 text-sm text-danger">{detailError}</div>}
        {!detailLoading && detail && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Badge variant={meta(detail.submission.status).badge} dot>{meta(detail.submission.status).label}</Badge>
                <span className="text-xs text-faint">Submitted {fmt(detail.submission.submitted_at)}</span>
              </div>
              <Button size="sm" onClick={() => setActionOpen((v) => !v)} className="text-xs">
                {actionOpen ? 'Cancel' : 'Record decision'}
              </Button>
            </div>

            {actionOpen && (
              <form onSubmit={submitReview} className="rounded-md border border-brand-500/25 bg-brand-500/5 p-4 space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="block">
                    <span className="mb-1 block text-[11px] font-semibold text-muted">Decision / status</span>
                    <select value={actionStatus} onChange={(e) => setActionStatus(e.target.value)} className="h-9 w-full rounded-[3px] border border-edge-strong bg-surface-2 px-2.5 text-xs text-ink outline-none focus:border-brand-500">
                      {['UNDER_REVIEW', 'ACCEPTED', 'REJECTED', 'SUBMITTED'].map((s) => <option key={s} value={s}>{s.replace('_', ' ')}</option>)}
                    </select>
                  </label>
                  <label className="block">
                    <span className="mb-1 block text-[11px] font-semibold text-muted">Remarks (saved to review)</span>
                    <input value={actionRemarks} onChange={(e) => setActionRemarks(e.target.value)} maxLength={500} placeholder="Optional reviewer note" className="h-9 w-full rounded-[3px] border border-edge-strong bg-surface-2 px-2.5 text-xs text-ink placeholder:text-faint outline-none focus:border-brand-500" />
                  </label>
                </div>
                <div className="flex justify-end">
                  <Button type="submit" size="sm" loading={saving} className="text-xs">Save review</Button>
                </div>
              </form>
            )}

            <div className="grid gap-4 lg:grid-cols-2">
              <div className="rounded-md border border-edge bg-surface-2/30 p-4">
                <h3 className="mb-3 text-xs font-semibold uppercase tracking-[0.08em] text-faint">Answers</h3>
                <div className="space-y-3">
                  {detail.answers.length === 0 ? <p className="text-sm text-faint">No answers recorded.</p> : detail.answers.map((a) => (
                    <div key={a.answer_id} className="min-w-0">
                      <p className="text-[10px] uppercase tracking-[0.08em] text-faint">{a.label}</p>
                      {a.field_type === 'file' && a.file_url ? (
                        <a href={a.file_url} target="_blank" rel="noreferrer" className="mt-1 inline-flex items-center gap-1.5 text-sm text-brand-400 hover:underline">
                          <FileText className="size-3.5" aria-hidden="true" />{a.file_name || 'Attached file'}
                        </a>
                      ) : (
                        <p className="mt-1 whitespace-pre-wrap break-words text-sm text-ink">{valueText(a)}</p>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              <div className="space-y-4">
                <div className="rounded-md border border-edge bg-surface-2/30 p-4">
                  <h3 className="mb-3 text-xs font-semibold uppercase tracking-[0.08em] text-faint">Status history</h3>
                  <div className="space-y-2">
                    {detail.status_history.length === 0 ? <p className="text-sm text-faint">No status changes yet.</p> : detail.status_history.map((h) => (
                      <div key={h.application_status_history_id} className="rounded border border-edge-subtle bg-surface-1 px-3 py-2">
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-xs text-ink"><span className="text-faint">{h.from_status || '—'}</span> → <span className="font-medium">{h.to_status}</span></p>
                          <span className="text-[10px] text-faint">{fmt(h.created_at)}</span>
                        </div>
                        {(h.reason || h.changed_by_email) && <p className="mt-1 text-[11px] text-subtle">{h.reason || ''}{h.reason && h.changed_by_email ? ' • ' : ''}{h.changed_by_email || ''}</p>}
                      </div>
                    ))}
                  </div>
                </div>

                <div className="rounded-md border border-edge bg-surface-2/30 p-4">
                  <h3 className="mb-3 text-xs font-semibold uppercase tracking-[0.08em] text-faint">Review records</h3>
                  <div className="space-y-2">
                    {detail.reviews.length === 0 ? <p className="text-sm text-faint">No review records yet.</p> : detail.reviews.map((r) => (
                      <div key={r.application_review_id} className="rounded border border-edge-subtle bg-surface-1 px-3 py-2">
                        <div className="flex items-center justify-between gap-2">
                          <Badge variant={meta(r.selection_status).badge} className="text-[10px]">{meta(r.selection_status).label}</Badge>
                          <span className="text-[10px] text-faint">{fmt(r.reviewed_at)}</span>
                        </div>
                        {r.remarks && <p className="mt-1 text-[11px] text-muted">{r.remarks}</p>}
                        {r.reviewer_email && <p className="mt-1 text-[10px] text-faint">{r.reviewer_email}</p>}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </section>
  )
}
