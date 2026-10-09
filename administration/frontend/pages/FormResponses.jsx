import { useMemo } from 'react'
import { ArrowLeft, CheckCircle2, Clock, FileText, Inbox, Search, XCircle } from 'lucide-react'
import { useParams } from 'react-router-dom'
import Badge from '../../../shared-features/frontend/components/Badge.jsx'
import Button from '../../../shared-features/frontend/components/Button.jsx'
import cn from '../utils/cn.js'

const DEMO_FORMS = {
  'recruitment-2026': {
    form_key: 'recruitment-2026',
    form_name: 'General Member Recruitment 2026',
    form_type: 'Recruitment',
    status: 'ACTIVE',
    opening_time: '2026-01-05T09:00:00Z',
    closing_time: '2026-06-30T23:59:00Z',
    description: 'Single-track application for new official AUSTRC club members.',
  },
  'workshop-2026': {
    form_key: 'workshop-2026',
    form_name: 'Robotics Workshop 2026',
    form_type: 'Workshop',
    status: 'ACTIVE',
    opening_time: '2026-03-01T09:00:00Z',
    closing_time: '2026-04-15T23:59:00Z',
    description: 'Multi-step registration for the spring robotics workshop.',
  },
  'bootcamp-2026': {
    form_key: 'bootcamp-2026',
    form_name: 'Embedded Bootcamp 2026',
    form_type: 'Bootcamp',
    status: 'ACTIVE',
    opening_time: '2026-05-10T09:00:00Z',
    closing_time: '2026-06-01T23:59:00Z',
    description: 'Hands-on embedded systems bootcamp with hardware kit.',
  },
  'subexec-recruitment-2025': {
    form_key: 'subexec-recruitment-2025',
    form_name: 'Sub-Executive Recruitment 2025',
    form_type: 'Recruitment',
    status: 'CLOSED',
    opening_time: '2025-09-01T09:00:00Z',
    closing_time: '2025-10-01T23:59:00Z',
    description: 'Open positions for the 2025–2026 executive panel.',
  },
  'workshop-2025': {
    form_key: 'workshop-2025',
    form_name: 'Robotics Workshop 2025',
    form_type: 'Workshop',
    status: 'CLOSED',
    opening_time: '2025-03-10T09:00:00Z',
    closing_time: '2025-04-05T23:59:00Z',
    description: 'Spring robotics workshop cohort two.',
  },
  'member-recruitment-2025': {
    form_key: 'member-recruitment-2025',
    form_name: 'General Member Recruitment 2025',
    form_type: 'Recruitment',
    status: 'CLOSED',
    opening_time: '2025-01-10T09:00:00Z',
    closing_time: '2025-04-30T23:59:00Z',
    description: 'First cohort of the 2025 membership drive.',
  },
}

const MOCK_SUBMISSIONS = [
  { id: 1, submission_number: 'FRM-2026-0014', applicant: 'Ayesha Rahman', email: 'ayesha.r@univ.edu', status: 'ACCEPTED', submitted_at: '2026-03-12T10:24:00Z' },
  { id: 2, submission_number: 'FRM-2026-0013', applicant: 'Tanvir Ahmed', email: 'tanvir.a@univ.edu', status: 'UNDER_REVIEW', submitted_at: '2026-03-11T18:02:00Z' },
  { id: 3, submission_number: 'FRM-2026-0012', applicant: 'Nusrat Jahan', email: 'nusrat.j@univ.edu', status: 'SUBMITTED', submitted_at: '2026-03-11T09:41:00Z' },
  { id: 4, submission_number: 'FRM-2026-0011', applicant: 'Rafiul Islam', email: 'rafiul.i@univ.edu', status: 'REJECTED', submitted_at: '2026-03-10T21:15:00Z' },
  { id: 5, submission_number: 'FRM-2026-0010', applicant: 'Mehjabin Chowdhury', email: 'mehjabin.c@univ.edu', status: 'ACCEPTED', submitted_at: '2026-03-10T14:33:00Z' },
  { id: 6, submission_number: 'FRM-2026-0009', applicant: 'Sabbir Hossain', email: 'sabbir.h@univ.edu', status: 'SUBMITTED', submitted_at: '2026-03-09T12:05:00Z' },
]

const SUBMISSION_BADGE = {
  SUBMITTED: { variant: 'info', label: 'Submitted' },
  UNDER_REVIEW: { variant: 'warning', label: 'Under review' },
  ACCEPTED: { variant: 'success', label: 'Accepted' },
  REJECTED: { variant: 'danger', label: 'Rejected' },
}

const SUBMISSION_ICON = {
  SUBMITTED: Clock,
  UNDER_REVIEW: Clock,
  ACCEPTED: CheckCircle2,
  REJECTED: XCircle,
}

function formatDateTime(iso) {
  return new Date(iso).toLocaleString('en-GB', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function FormResponses() {
  const { formKey } = useParams()
  const form = DEMO_FORMS[formKey] || DEMO_FORMS['workshop-2026']

  const submissions = useMemo(() => MOCK_SUBMISSIONS, [])

  const metrics = useMemo(
    () => ({
      total: submissions.length,
      accepted: submissions.filter((s) => s.status === 'ACCEPTED').length,
      underReview: submissions.filter((s) => s.status === 'UNDER_REVIEW').length,
      rejected: submissions.filter((s) => s.status === 'REJECTED').length,
    }),
    [submissions],
  )

  return (
    <section className="space-y-4">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          <Button to="/administration/forms" variant="ghost" size="sm" className="mt-0.5 shrink-0" title="Back to forms">
            <ArrowLeft className="size-4" aria-hidden="true" />
          </Button>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="truncate font-display text-xl font-bold tracking-tight text-ink">
                {form.form_name}
              </h1>
              <Badge
                variant={form.status === 'ACTIVE' ? 'success' : 'danger'}
                dot={form.status === 'ACTIVE'}
              >
                {form.status === 'ACTIVE' ? 'Open' : 'Closed'}
              </Badge>
            </div>
            <p className="mt-0.5 text-xs text-subtle">{form.description}</p>
            <p className="mt-1 text-[11px] text-faint">
              <code className="font-mono text-brand-300">{form.form_key}</code> ·{' '}
              {form.form_type} · Responses stored in{' '}
              <code className="font-mono">adm_form_submissions</code>
            </p>
          </div>
        </div>
        <Button to="/administration/applications" variant="secondary" size="sm" className="shrink-0">
          <FileText className="size-3.5" aria-hidden="true" />
          <span>Open review hub</span>
        </Button>
      </header>

      {/* Metrics */}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {[
          { label: 'Submissions', value: metrics.total, icon: Inbox, accent: 'text-info' },
          { label: 'Under review', value: metrics.underReview, icon: Clock, accent: 'text-warning' },
          { label: 'Accepted', value: metrics.accepted, icon: CheckCircle2, accent: 'text-brand-400' },
          { label: 'Rejected', value: metrics.rejected, icon: XCircle, accent: 'text-danger' },
        ].map((metric) => (
          <div key={metric.label} className="flex items-center gap-3 rounded-md border border-edge bg-surface-1 p-3.5">
            <span className={cn('grid size-9 shrink-0 place-items-center rounded-sm border border-edge bg-surface-2', metric.accent)}>
              <metric.icon className="size-4" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="text-lg font-bold leading-none text-ink">{metric.value}</p>
              <p className="mt-1 text-[10px] uppercase tracking-[0.08em] text-faint">{metric.label}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Submissions table */}
      <div className="overflow-hidden rounded-md border border-edge bg-surface-1">
        <div className="flex items-center justify-between gap-3 border-b border-edge-subtle px-4 py-3">
          <h2 className="font-display text-sm font-bold text-ink">Submissions</h2>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-faint" aria-hidden="true" />
            <input
              type="search"
              placeholder="Search applicant or email..."
              aria-label="Search submissions"
              className="h-8 w-full rounded-md border border-edge bg-surface-2 pl-9 pr-3 text-xs text-ink placeholder:text-faint transition-colors duration-base ease-standard outline-none focus:border-brand-400 sm:w-64"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-left">
            <thead>
              <tr className="border-b border-edge-subtle text-[10px] uppercase tracking-[0.1em] text-faint">
                <th className="px-4 py-2.5 font-normal">Submission</th>
                <th className="px-4 py-2.5 font-normal">Applicant</th>
                <th className="px-4 py-2.5 font-normal">Status</th>
                <th className="px-4 py-2.5 font-normal">Submitted</th>
                <th className="px-4 py-2.5 text-right font-normal">Action</th>
              </tr>
            </thead>
            <tbody>
              {submissions.map((submission) => {
                const badge = SUBMISSION_BADGE[submission.status] || SUBMISSION_BADGE.SUBMITTED
                const Icon = SUBMISSION_ICON[submission.status] || Clock
                return (
                  <tr
                    key={submission.id}
                    className="border-b border-edge-subtle transition-colors duration-base ease-standard last:border-b-0 hover:bg-surface-2"
                  >
                    <td className="px-4 py-3 font-mono text-xs text-brand-300">{submission.submission_number}</td>
                    <td className="px-4 py-3">
                      <p className="text-sm font-medium text-ink">{submission.applicant}</p>
                      <p className="text-[11px] text-faint">{submission.email}</p>
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant={badge.variant} dot className="text-[10px]">
                        <Icon className="size-3" aria-hidden="true" />
                        {badge.label}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-xs text-subtle">
                      {formatDateTime(submission.submitted_at)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Button to="/administration/applications" variant="ghost" size="sm" className="text-[11px]">
                        Review
                      </Button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>

        <div className="flex items-center justify-between gap-3 border-t border-edge-subtle px-4 py-3">
          <p className="text-[11px] text-faint">
            Showing {submissions.length} of {submissions.length} submissions
          </p>
          <div className="flex items-center gap-1.5">
            <Button variant="secondary" size="sm" disabled aria-label="Previous page">
              Prev
            </Button>
            <span className="px-2 font-mono text-[11px] text-subtle">1 / 1</span>
            <Button variant="secondary" size="sm" disabled aria-label="Next page">
              Next
            </Button>
          </div>
        </div>
      </div>

      <p className="text-[11px] text-faint">
        The responses view is UI-only and seeded from mock data until the submission hub backend is wired.
      </p>
    </section>
  )
}

export default FormResponses