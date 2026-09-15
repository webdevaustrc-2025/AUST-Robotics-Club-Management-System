import { Calendar, FileText } from 'lucide-react'
import Button from '../../../shared-features/frontend/components/Button.jsx'

const DEMO_FORM = {
  id: 'form_demo_001',
  form_key: 'workshop-2026',
  name: 'Workshop Registration',
  form_type: 'recruitment',
  opening_time: '2026-01-15T09:00:00Z',
  description:
    'Dynamic multi-step registration form — ported form builder demo seeded from local mock data.',
}

function FormManagement() {
  return (
    <section className="space-y-4">
      <header>
        <h1 className="font-display text-xl font-bold tracking-tight text-ink">Form Management</h1>
        <p className="mt-0.5 text-xs text-subtle">
          Dynamic recruitment, workshop, bootcamp and custom forms backed by{' '}
          <code className="font-mono text-brand-300">adm_forms</code>.
        </p>
      </header>

      <div className="space-y-2">
        <div className="flex items-center justify-between gap-3 rounded-md border border-edge bg-surface-1 p-4">
          <div className="flex min-w-0 items-center gap-3">
            <div className="grid size-10 shrink-0 place-items-center rounded-sm border border-edge bg-surface-2 text-brand-400">
              <FileText className="size-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h3 className="truncate text-sm font-semibold text-ink">{DEMO_FORM.name}</h3>
              </div>
              <p className="mt-0.5 flex items-center gap-1.5 text-[11px] text-subtle">
                <Calendar className="size-3" aria-hidden="true" />
                opens Jan 15, 2026
                <span className="mx-1 text-faint">|</span>
                <code className="font-mono text-faint">{DEMO_FORM.form_key}</code>
              </p>
            </div>
          </div>
          <Button
            to="/administration/forms/workshop-2026/builder"
            variant="primary"
            size="sm"
            className="shrink-0"
          >
            Open Form Builder
          </Button>
        </div>

        <p className="text-[11px] text-subtle">
          The builder is UI-only for now. Saving simulates persistence until the Administration
          backend forms API is wired.
        </p>
      </div>
    </section>
  )
}

export default FormManagement