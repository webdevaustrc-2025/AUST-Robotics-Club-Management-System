import { Fragment, useEffect, useMemo, useState } from 'react'
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  FileText,
  Inbox,
  Search,
  XCircle,
} from 'lucide-react'
import { useParams } from 'react-router-dom'
import Badge from '../../../shared-features/frontend/components/Badge.jsx'
import Button from '../../../shared-features/frontend/components/Button.jsx'
import Loader from '../../../shared-features/frontend/components/Loader.jsx'
import cn from '../utils/cn.js'
import { formService, getErrorMessage } from '../services/formService.js'

const STATUS_META = {
  SUBMITTED: { badge: 'info', label: 'Submitted', icon: Inbox, accent: 'text-info' },
  DRAFT: { badge: 'neutral', label: 'Draft', icon: FileText, accent: 'text-subtle' },
  UNDER_REVIEW: { badge: 'warning', label: 'Under review', icon: Clock, accent: 'text-warning' },
  ACCEPTED: { badge: 'success', label: 'Accepted', icon: CheckCircle2, accent: 'text-brand-400' },
  REJECTED: { badge: 'danger', label: 'Rejected', icon: XCircle, accent: 'text-danger' },
}

const STATUS_ORDER = ['SUBMITTED', 'UNDER_REVIEW', 'ACCEPTED', 'REJECTED', 'DRAFT']
const PAGE_SIZE = 10

function statusMeta(status) {
  const meta = STATUS_META[status]
  if (meta) return meta
  return { badge: 'neutral', label: status || '—', icon: FileText, accent: 'text-subtle' }
}

function formatDateTime(iso) {
  if (!iso) return '—'
  return new Date(iso).toLocaleString('en-GB', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

/** Formats one stored answer into its display text for the table/search. */
function formatAnswerText(answer) {
  const { field_type, value_text, value_number, value_date, value_json, options } = answer

  switch (field_type) {
    case 'select':
      return options[0] || value_text || '—'
    case 'multi-select':
      if (options.length) return options.join(', ')
      if (Array.isArray(value_json) && value_json.length) return value_json.join(', ')
      return '—'
    case 'checkbox':
      if (options[0]) return options[0]
      return value_json === true ? 'Yes' : '—'
    case 'number':
      return value_number != null ? String(value_number) : value_text || '—'
    case 'date':
      return value_date || value_text || '—'
    case 'file':
      return value_text || '—'
    default:
      if (value_text) return value_text
      if (value_json === true) return 'Yes'
      if (value_json === false) return 'No'
      if (Array.isArray(value_json) && value_json.length) return value_json.join(', ')
      if (value_json != null && typeof value_json === 'object') return JSON.stringify(value_json)
      return value_date || '—'
  }
}

/** Escapes one cell so commas, quotes and newlines stay valid CSV. */
function csvEscape(value) {
  const text = value == null ? '' : String(value)
  if (/[",\n\r]/.test(text)) return `"${text.replace(/"/g, '""')}"`
  return text
}

/** Builds and downloads a CSV of every response, one row per submission. */
function exportResponsesCsv(data) {
  if (!data || data.submissions.length === 0) return

  const columns = []
  const seenKeys = new Set()
  for (const submission of data.submissions) {
    for (const answer of submission.answers) {
      if (!seenKeys.has(answer.field_key)) {
        seenKeys.add(answer.field_key)
        columns.push({ key: answer.field_key, label: answer.label })
      }
    }
  }

  const headers = ['Submission', 'Submitted', 'Status', ...columns.map((column) => column.label)]
  const rows = data.submissions.map((submission) => {
    const byKey = new Map(submission.answers.map((answer) => [answer.field_key, answer]))
    return [
      submission.submission_number,
      formatDateTime(submission.submitted_at),
      statusMeta(submission.status).label,
      ...columns.map((column) => {
        const answer = byKey.get(column.key)
        return answer ? formatAnswerText(answer) : ''
      }),
    ]
      .map(csvEscape)
      .join(',')
  })

  const csvContent = [headers.map(csvEscape).join(','), ...rows].join('\n')
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.setAttribute('download', `${data.form.form_key}_responses_${new Date().toISOString().slice(0, 10)}.csv`)
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}

function FormResponses() {
  const { formKey } = useParams()

  // `key={formKey}` remounts the content when the route changes, resetting its
  // search/expansion/pagination state so one form's view never bleeds into
  // another. The effect below then only talks to the API.
  return <ResponsesContent key={formKey} formKey={formKey} />
}

function ResponsesContent({ formKey }) {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(null)
  const [search, setSearch] = useState('')
  const [expanded, setExpanded] = useState(new Set())
  const [page, setPage] = useState(1)
  const [exported, setExported] = useState(false)

  useEffect(() => {
    let active = true
    formService
      .getResponses(formKey)
      .then((payload) => {
        if (active) setData(payload)
      })
      .catch((error) => {
        if (active) setLoadError(getErrorMessage(error))
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [formKey])

  const form = data?.form || null

  const filtered = useMemo(() => {
    if (!data) return []
    const term = search.trim().toLowerCase()
    const source = data.submissions
    if (!term) return source

    return source.filter((submission) => {
      if (submission.submission_number.toLowerCase().includes(term)) return true
      if ((submission.applicant_name_snapshot || '').toLowerCase().includes(term)) return true
      if ((submission.applicant_email_snapshot || '').toLowerCase().includes(term)) return true
      return submission.answers.some((answer) => {
        const label = (answer.label || '').toLowerCase()
        const value = formatAnswerText(answer).toLowerCase()
        return label.includes(term) || value.includes(term)
      })
    })
  }, [data, search])

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const safePage = Math.min(page, pageCount)
  const pageRows = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE)

  const metricCards = useMemo(() => {
    if (!data) return []
    const byStatus = data.metrics?.by_status || {}
    const present = Object.keys(byStatus)
    const ordered = [...STATUS_ORDER.filter((status) => byStatus[status])]
    for (const status of present) {
      if (!ordered.includes(status)) ordered.push(status)
    }
    return ordered.map((status) => ({ status, count: byStatus[status] }))
  }, [data])

  const toggleExpanded = (submissionId) => {
    setExpanded((current) => {
      const next = new Set(current)
      if (next.has(submissionId)) next.delete(submissionId)
      else next.add(submissionId)
      return next
    })
  }

  const handleExport = () => {
    if (!data || data.submissions.length === 0) return
    exportResponsesCsv(data)
    setExported(true)
    setTimeout(() => setExported(false), 1600)
  }

  if (loading) return <Loader label="Loading responses..." />

  if (loadError || !form) {
    return (
      <section className="space-y-4">
        <header className="flex items-start gap-3">
          <Button to="/administration/forms" variant="ghost" size="sm" className="mt-0.5 shrink-0" title="Back to forms">
            <ArrowLeft className="size-4" aria-hidden="true" />
          </Button>
          <div>
            <h1 className="font-display text-xl font-bold tracking-tight text-ink">
              {form?.form_name || 'Form responses'}
            </h1>
          </div>
        </header>
        <div className="rounded-md border border-danger/30 bg-danger/10 p-4 text-sm text-danger">
          {loadError || `Form "${formKey}" was not found.`}
        </div>
      </section>
    )
  }

  return (
    <section className="space-y-4">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          <Button to="/administration/forms" variant="ghost" size="sm" className="mt-0.5 shrink-0" title="Back to forms">
            <ArrowLeft className="size-4" aria-hidden="true" />
          </Button>
          <div className="min-w-0">
            <h1 className="truncate font-display text-xl font-bold tracking-tight text-ink">
              {form.form_name}
            </h1>
            {form.form_description && (
              <p className="mt-0.5 text-xs text-subtle">{form.form_description}</p>
            )}
          </div>
        </div>
      </header>

      {/* Metrics */}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <div className="flex items-center gap-3 rounded-md border border-edge bg-surface-1 p-3.5">
          <span className="grid size-9 shrink-0 place-items-center rounded-sm border border-edge bg-surface-2 text-brand-400">
            <Inbox className="size-4" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="text-lg font-bold leading-none text-ink">{data.metrics.total}</p>
            <p className="mt-1 text-[10px] uppercase tracking-[0.08em] text-faint">Responses</p>
          </div>
        </div>
        {metricCards.map(({ status, count }) => {
          const meta = statusMeta(status)
          const Icon = meta.icon
          return (
            <div key={status} className="flex items-center gap-3 rounded-md border border-edge bg-surface-1 p-3.5">
              <span className={cn('grid size-9 shrink-0 place-items-center rounded-sm border border-edge bg-surface-2', meta.accent)}>
                <Icon className="size-4" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="text-lg font-bold leading-none text-ink">{count}</p>
                <p className="mt-1 text-[10px] uppercase tracking-[0.08em] text-faint">{meta.label}</p>
              </div>
            </div>
          )
        })}
      </div>

      {/* Submissions table */}
      <div className="overflow-hidden rounded-md border border-edge bg-surface-1">
        <div className="flex items-center justify-between gap-3 border-b border-edge-subtle px-4 py-3">
          <h2 className="font-display text-sm font-bold text-ink">
            Submissions{' '}
            <span className="ml-1 font-mono text-xs font-normal text-faint">{data.metrics.total}</span>
          </h2>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={handleExport}
              disabled={data.submissions.length === 0}
              title={
                data.submissions.length === 0
                  ? 'No responses to export yet'
                  : 'Download every response as a CSV file'
              }
              className="text-xs"
            >
              {exported ? (
                <Check className="size-3.5" aria-hidden="true" />
              ) : (
                <Download className="size-3.5" aria-hidden="true" />
              )}
              <span>{exported ? 'Exported' : 'Export CSV'}</span>
            </Button>
            <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-faint" aria-hidden="true" />
            <input
              type="search"
              placeholder="Search submission or answer..."
              aria-label="Search submissions"
              value={search}
              onChange={(event) => {
                setSearch(event.target.value)
                setPage(1)
              }}
              className="h-8 w-full rounded-md border border-edge bg-surface-2 pl-9 pr-3 text-xs text-ink placeholder:text-faint transition-colors duration-base ease-standard outline-none focus:border-brand-400 sm:w-64"
            />
            </div>
          </div>
        </div>

        {pageRows.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2 px-4 py-14 text-center">
            <span className="grid size-10 place-items-center rounded-full border border-edge bg-surface-2 text-faint">
              <Inbox className="size-5" aria-hidden="true" />
            </span>
            <p className="text-sm font-medium text-muted">
              {search.trim() ? 'No submissions match your search.' : 'No responses yet.'}
            </p>
            <p className="max-w-sm text-[11px] leading-relaxed text-faint">
              {search.trim()
                ? 'Try a different search term — matching covers the submission number, applicant and answer text.'
                : 'Share the public link to start collecting responses.'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left">
              <thead>
                <tr className="border-b border-edge-subtle text-[10px] uppercase tracking-[0.1em] text-faint">
                  <th className="px-4 py-2.5 font-normal">Submission</th>
                  <th className="px-4 py-2.5 font-normal">Applicant</th>
                  <th className="px-4 py-2.5 font-normal">Status</th>
                  <th className="px-4 py-2.5 font-normal">Submitted</th>
                  <th className="px-4 py-2.5" />
                </tr>
              </thead>
              <tbody>
                {pageRows.map((submission) => {
                  const meta = statusMeta(submission.status)
                  const Icon = meta.icon
                  const isOpen = expanded.has(submission.submission_id)
                  return (
                    <Fragment key={submission.submission_id}>
                      <tr className="border-b border-edge-subtle transition-colors duration-base ease-standard last:border-b-0 hover:bg-surface-2">
                        <td className="px-4 py-3 font-mono text-xs text-brand-300">
                          {submission.submission_number}
                        </td>
                        <td className="px-4 py-3">
                          <p className="text-sm font-medium text-ink">
                            {submission.applicant_name_snapshot || '—'}
                          </p>
                          <p className="text-[11px] text-faint">
                            {submission.applicant_email_snapshot || 'No respondent identity recorded'}
                          </p>
                        </td>
                        <td className="px-4 py-3">
                          <Badge variant={meta.badge} dot className="text-[10px]">
                            <Icon className="size-3" aria-hidden="true" />
                            {meta.label}
                          </Badge>
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap text-xs text-subtle">
                          {formatDateTime(submission.submitted_at)}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => toggleExpanded(submission.submission_id)}
                            aria-expanded={isOpen}
                            aria-label={isOpen ? 'Hide answers' : 'Show answers'}
                            className="text-[11px]"
                          >
                            <ChevronDown className={cn('size-3.5 transition-transform duration-base ease-standard', isOpen && 'rotate-180')} aria-hidden="true" />
                            <span>{isOpen ? 'Hide answers' : 'View answers'}</span>
                          </Button>
                        </td>
                      </tr>
                      {isOpen && (
                        <tr className="border-b border-edge-subtle bg-surface-2/40 last:border-b-0">
                          <td colSpan={5} className="px-4 py-4 sm:px-6">
                            <AnswerList answers={submission.answers} />
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}

        <div className="flex items-center justify-between gap-3 border-t border-edge-subtle px-4 py-3">
          <p className="text-[11px] text-faint">
            {pageRows.length === 0
              ? 'No submissions'
              : `Showing ${(safePage - 1) * PAGE_SIZE + 1}–${(safePage - 1) * PAGE_SIZE + pageRows.length} of ${filtered.length} ${filtered.length === 1 ? 'submission' : 'submissions'}`}
          </p>
          {filtered.length > PAGE_SIZE && (
            <div className="flex items-center gap-1.5">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                disabled={safePage <= 1}
                onClick={() => setPage(safePage - 1)}
                aria-label="Previous page"
              >
                <ChevronLeft className="size-3.5" aria-hidden="true" />
                <span>Prev</span>
              </Button>
              <span className="px-2 font-mono text-[11px] text-subtle">
                {safePage} / {pageCount}
              </span>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                disabled={safePage >= pageCount}
                onClick={() => setPage(safePage + 1)}
                aria-label="Next page"
              >
                <span>Next</span>
                <ChevronRight className="size-3.5" aria-hidden="true" />
              </Button>
            </div>
          )}
        </div>
      </div>
    </section>
  )
}

/** Renders the answers of one submission as label / value pairs. */
function AnswerList({ answers }) {
  if (answers.length === 0) {
    return <p className="text-sm text-faint">This submission has no recorded answers.</p>
  }

  return (
    <div className="grid grid-cols-1 gap-x-8 gap-y-3 sm:grid-cols-2">
      {answers.map((answer) => (
        <div key={answer.answer_id} className="min-w-0">
          <p className="text-[10px] uppercase tracking-[0.08em] text-faint">{answer.label}</p>
          {answer.field_type === 'file' ? (
            <p className="mt-1 flex items-center gap-1.5 text-sm text-muted">
              {answer.file_id ? (
                answer.file_url ? (
                  <a
                    href={answer.file_url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex min-w-0 items-center gap-1.5 text-brand-400 underline-offset-2 hover:underline"
                  >
                    <FileText className="size-3.5 shrink-0" aria-hidden="true" />
                    <span className="truncate">{answer.file_name || 'Attached file'}</span>
                  </a>
                ) : (
                  <>
                    <FileText className="size-3.5 text-brand-400" aria-hidden="true" />
                    <span>File attached</span>
                  </>
                )
              ) : (
                <span className="text-faint">No file</span>
              )}
            </p>
          ) : (
            <p className="mt-1 whitespace-pre-wrap break-words text-sm font-medium text-ink">
              {formatAnswerText(answer)}
            </p>
          )}
        </div>
      ))}
    </div>
  )
}

export default FormResponses