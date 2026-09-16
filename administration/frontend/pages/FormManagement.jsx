import { useMemo, useState } from 'react'
import {
  FileText,
  Inbox,
  Plus,
  Search,
  SlidersHorizontal,
} from 'lucide-react'
import Button from '../../../shared-features/frontend/components/Button.jsx'
import cn from '../utils/cn.js'

const DEMO_FORMS = [
  {
    id: 1,
    form_key: 'recruitment-2026',
    form_name: 'General Member Recruitment 2026',
    form_type: 'Recruitment',
    status: 'ACTIVE',
    opening_time: '2026-01-05T09:00:00Z',
    closing_time: '2026-06-30T23:59:00Z',
    description: 'Single-track application for new official AUSTRC club members.',
    response_count: 148,
    field_count: 12,
  },
  {
    id: 2,
    form_key: 'workshop-2026',
    form_name: 'Robotics Workshop 2026',
    form_type: 'Workshop',
    status: 'ACTIVE',
    opening_time: '2026-03-01T09:00:00Z',
    closing_time: '2026-04-15T23:59:00Z',
    description: 'Multi-step registration for the spring robotics workshop.',
    response_count: 87,
    field_count: 9,
  },
  {
    id: 3,
    form_key: 'bootcamp-2026',
    form_name: 'Embedded Bootcamp 2026',
    form_type: 'Bootcamp',
    status: 'ACTIVE',
    opening_time: '2026-05-10T09:00:00Z',
    closing_time: '2026-06-01T23:59:00Z',
    description: 'Hands-on embedded systems bootcamp with hardware kit.',
    response_count: 0,
    field_count: 7,
  },
  {
    id: 4,
    form_key: 'subexec-recruitment-2025',
    form_name: 'Sub-Executive Recruitment 2025',
    form_type: 'Recruitment',
    status: 'CLOSED',
    opening_time: '2025-09-01T09:00:00Z',
    closing_time: '2025-10-01T23:59:00Z',
    description: 'Open positions for the 2025–2026 executive panel.',
    response_count: 213,
    field_count: 15,
  },
  {
    id: 5,
    form_key: 'workshop-2025',
    form_name: 'Robotics Workshop 2025',
    form_type: 'Workshop',
    status: 'CLOSED',
    opening_time: '2025-03-10T09:00:00Z',
    closing_time: '2025-04-05T23:59:00Z',
    description: 'Spring robotics workshop cohort two.',
    response_count: 132,
    field_count: 9,
  },
  {
    id: 6,
    form_key: 'member-recruitment-2025',
    form_name: 'General Member Recruitment 2025',
    form_type: 'Recruitment',
    status: 'CLOSED',
    opening_time: '2025-01-10T09:00:00Z',
    closing_time: '2025-04-30T23:59:00Z',
    description: 'First cohort of the 2025 membership drive.',
    response_count: 301,
    field_count: 11,
  },
]

const FILTERS = [
  { key: 'ALL', label: 'All' },
  { key: 'ACTIVE', label: 'Active' },
  { key: 'CLOSED', label: 'Closed' },
]

function formatDate(iso) {
  if (!iso) return '—'
  return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
}

function FormCard({ form }) {
  const builderPath = `/administration/forms/${form.form_key}/builder`
  const responsesPath = `/administration/forms/${form.form_key}/responses`

  return (
    <article className="group flex min-h-[10.5rem] flex-col rounded-md border border-edge bg-surface-1 p-4 transition-colors duration-base ease-standard hover:border-edge-strong hover:bg-surface-2">
      <div className="flex flex-1 items-start gap-3">
        <div
          className={cn(
            'grid size-10 shrink-0 place-items-center rounded-sm border bg-surface-2',
            form.status === 'ACTIVE'
              ? 'border-brand-500/30 text-brand-400'
              : form.status === 'CLOSED'
                ? 'border-danger/30 text-danger'
                : 'border-edge text-subtle',
          )}
        >
          <FileText className="size-5" aria-hidden="true" />
        </div>
        <div className="min-w-0 flex-1">
          <h3 className="truncate font-display text-sm font-semibold text-ink">{form.form_name}</h3>
          <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-subtle">{form.description}</p>
        </div>
      </div>

      <div className="mb-4 mt-8 grid grid-cols-3 gap-3 px-4 text-center">
        <div>
          <p className="text-sm font-bold text-ink">{form.field_count}</p>
          <p className="text-[10px] uppercase tracking-[0.08em] text-faint">Fields</p>
        </div>
        <div>
          <p className="text-sm font-bold text-ink">{form.response_count}</p>
          <p className="text-[10px] uppercase tracking-[0.08em] text-faint">Responses</p>
        </div>
        <div>
          <p className="text-sm font-bold text-ink">
            {form.status === 'ACTIVE' ? formatDate(form.closing_time) : formatDate(form.opening_time)}
          </p>
          <p className="text-[10px] uppercase tracking-[0.08em] text-faint">
            {form.status === 'ACTIVE' ? 'Closes' : 'Opened'}
          </p>
        </div>
      </div>

      <div className="mt-4 flex items-center gap-2">
        <Button
          to={responsesPath}
          variant="secondary"
          size="sm"
          className="flex-1 text-xs"
          title={`View responses for ${form.form_name}`}
        >
          <Inbox className="size-3.5" aria-hidden="true" />
          <span>Responses</span>
        </Button>
        <Button
          to={builderPath}
          variant="primary"
          size="sm"
          className="flex-1 text-xs bg-gradient-to-r from-brand-700 to-brand-500 text-white shadow-sm shadow-brand-700/30"
          title={`Open ${form.form_name} in the form builder`}
        >
          <SlidersHorizontal className="size-3.5" aria-hidden="true" />
          <span>Edit</span>
        </Button>
      </div>
    </article>
  )
}

function FormManagement() {
  const [filter, setFilter] = useState('ALL')
  const [query, setQuery] = useState('')

  const filteredForms = useMemo(() => {
    const q = query.trim().toLowerCase()
    return DEMO_FORMS.filter((form) => {
      if (filter !== 'ALL' && form.status !== filter) return false
      if (!q) return true
      return (
        form.form_name.toLowerCase().includes(q) ||
        form.form_type.toLowerCase().includes(q) ||
        form.form_key.toLowerCase().includes(q)
      )
    })
  }, [filter, query])

  const visibleCounts = (key) =>
    key === 'ALL' ? DEMO_FORMS.length : DEMO_FORMS.filter((f) => f.status === key).length

  return (
    <section className="space-y-4">
      {/* Page header */}
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-ink">Form Management</h1>
        </div>
        <Button to="/administration/forms/new/builder" size="md" className="shadow-glow">
          <Plus className="size-4" aria-hidden="true" />
          <span>Create form</span>
        </Button>
      </header>

      {/* Filter bar */}
      <div className="flex flex-wrap items-center gap-3">
        <div
          role="tablist"
          aria-label="Filter forms by status"
          className="flex items-center gap-1 rounded-md border border-edge bg-surface-1 p-1"
        >
          {FILTERS.map((tab) => {
            const isActive = filter === tab.key
            return (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setFilter(tab.key)}
                className={cn(
                  'flex h-8 items-center gap-1.5 rounded-md px-3 text-xs font-medium transition-all duration-base ease-standard',
                  isActive
                    ? 'bg-gradient-to-r from-brand-700 to-brand-500 text-white shadow-sm shadow-brand-700/30'
                    : 'text-subtle hover:text-muted',
                )}
              >
                <span>{tab.label}</span>
                <span
                  className={cn(
                    'rounded-full px-1.5 py-0.5 font-mono text-[10px]',
                    isActive ? 'bg-white/20 text-white' : 'bg-surface-3 text-faint',
                  )}
                >
                  {visibleCounts(tab.key)}
                </span>
              </button>
            )
          })}
        </div>

        <div className="relative min-w-0 flex-1">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-faint"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search forms by name, type or key..."
            aria-label="Search forms"
            className="h-9 w-full rounded-md border border-edge bg-surface-1 pl-9 pr-3 text-xs text-ink placeholder:text-faint transition-colors duration-base ease-standard outline-none focus:border-brand-400"
          />
        </div>
      </div>

      {/* Form grid */}
      {filteredForms.length > 0 ? (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {filteredForms.map((form) => (
            <FormCard key={form.id} form={form} />
          ))}
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center rounded-md border border-dashed border-edge bg-surface-1/40 px-6 py-16 text-center">
          <span className="grid size-12 place-items-center rounded-full border border-edge bg-surface-2 text-faint">
            <FileText className="size-5" aria-hidden="true" />
          </span>
          <p className="mt-4 text-sm font-semibold text-muted">
            No {filter === 'ALL' ? '' : filter.toLowerCase() + ' '}forms found
          </p>
          <p className="mt-1 max-w-xs text-xs text-subtle">
            {query
              ? 'Try a different search term or clear the query.'
              : 'Create a new form to start collecting applications.'}
          </p>
          {!query && (
            <Button to="/administration/forms/new/builder" variant="ghost" size="sm" className="mt-4">
              <Plus className="size-3.5" aria-hidden="true" />
              <span>Create form</span>
            </Button>
          )}
        </div>
      )}
    </section>
  )
}

export default FormManagement
