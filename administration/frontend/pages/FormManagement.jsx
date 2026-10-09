import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import {
  AlertTriangle,
  Calendar,
  Check,
  Copy,
  CopyPlus,
  Download,
  Eye,
  EyeOff,
  FileText,
  Grid,
  Inbox,
  List,
  MoreVertical,
  Plus,
  Rocket,
  Share2,
  SlidersHorizontal,
  Trash2,
  X,
} from 'lucide-react'
import Loader from '../../../shared-features/frontend/components/Loader.jsx'
import Badge from '../../../shared-features/frontend/components/Badge.jsx'
import Button from '../../../shared-features/frontend/components/Button.jsx'
import Modal from '../../../shared-features/frontend/components/Modal.jsx'
import formService, { getErrorMessage } from '../services/formService.js'
import PublishSuccessModal from '../components/PublishSuccessModal.jsx'
import { defaultApplicationDeadline } from '../components/builder/formDefinition.js'
import DateTimeInput from '../components/DateTimeInput.jsx'
import cn from '../utils/cn.js'

const STATUS_FILTERS = [
  { key: 'ALL', label: 'All Forms' },
  { key: 'ACTIVE', label: 'Active' },
  { key: 'CLOSED', label: 'Closed' },
  { key: 'DRAFT', label: 'Drafts' },
]

function formatDate(iso) {
  if (!iso) return '—'
  return new Date(iso).toLocaleDateString('en-GB', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  })
}

function FormManagement() {
  const navigate = useNavigate()
  const location = useLocation()
  const [forms, setForms] = useState([])
  const [filter, setFilter] = useState('ALL')
  const [viewMode, setViewMode] = useState('grid') // 'grid' | 'list'
  const [selectedIds, setSelectedIds] = useState(new Set())
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(null)
  const [submitting, setSubmitting] = useState(false)
  const [publishing, setPublishing] = useState(false)

  // Interactive UI modals & actions
  const [activeMenuId, setActiveMenuId] = useState(null)
  const [previewForm, setPreviewForm] = useState(null)
  const [deleteForm, setDeleteForm] = useState(null)
  const [publishedForm, setPublishedForm] = useState(null)
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false)
  const [toastMessage, setToastMessage] = useState(null)

  // New form modal draft state
  const [newFormData, setNewFormData] = useState({
    name: '',
    key: '',
    type: 'Recruitment',
    description: '',
    closing_time: defaultApplicationDeadline(),
  })

  // Anchor of the currently open dropdown. Only the open card attaches the ref,
  // so it always resolves to the menu that is actually on screen. A single ref
  // shared by every card would track whichever card mounted last, and the
  // outside-click close would then unmount an open menu before its buttons
  // received the click.
  const openMenuRef = useRef(null)
  useEffect(() => {
    function handleClickOutside(event) {
      if (openMenuRef.current && !openMenuRef.current.contains(event.target)) {
        setActiveMenuId(null)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  // Auto-dismiss toast
  useEffect(() => {
    if (!toastMessage) return
    const timer = setTimeout(() => setToastMessage(null), 3500)
    return () => clearTimeout(timer)
  }, [toastMessage])

  const showToast = useCallback((msg) => {
    setToastMessage(msg)
  }, [])

  // The builder navigates here after a successful save, passing the
  // confirmation through router state. Adopt it during render (rather than in
  // an effect) so the toast shows on the same paint as the route change.
  const incomingToast = location.state?.toast
  const [consumedToast, setConsumedToast] = useState(null)
  if (incomingToast && incomingToast !== consumedToast) {
    setConsumedToast(incomingToast)
    setToastMessage(incomingToast)
  }

  // Drop the router state afterwards so back-navigation or a reload does not
  // replay the message. No setState here, so it stays clear of the effect lint.
  useEffect(() => {
    if (!location.state?.toast) return

    navigate(location.pathname, { replace: true, state: null })
  }, [location.state, location.pathname, navigate])

  const loadForms = useCallback(async () => {
    setLoading(true)
    setLoadError(null)
    try {
      setForms(await formService.list())
    } catch (error) {
      setLoadError(getErrorMessage(error))
    } finally {
      setLoading(false)
    }
  }, [])

  // Initial load. State updates happen after the request resolves so the effect
  // itself never performs a synchronous render update.
  useEffect(() => {
    let cancelled = false

    formService
      .list()
      .then((data) => {
        if (!cancelled) setForms(data)
      })
      .catch((error) => {
        if (!cancelled) setLoadError(getErrorMessage(error))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [])

  // Filtered forms
  const filteredForms = useMemo(() => {
    return forms.filter((form) => filter === 'ALL' || form.status === filter)
  }, [forms, filter])

  // Count helper for tabs
  const getTabCount = (key) => {
    if (key === 'ALL') return forms.length
    return forms.filter((f) => f.status === key).length
  }

  // Multi-select handlers
  const handleSelectAll = (e) => {
    if (e.target.checked) {
      setSelectedIds(new Set(filteredForms.map((f) => f.id)))
    } else {
      setSelectedIds(new Set())
    }
  }

  const handleToggleSelect = (id) => {
    setSelectedIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  // Action: Duplicate Form
  const handleDuplicateForm = async (form) => {
    setActiveMenuId(null)
    try {
      const copy = await formService.duplicate(form.form_key)
      setForms((prev) => [copy, ...prev])
      showToast(`Created duplicate draft "${copy.form_name}"`)
    } catch (error) {
      showToast(getErrorMessage(error))
    }
  }

  // Action: Publish every selected form. Each form is validated server-side, so
  // successes and failures are collected independently.
  const handlePublishSelected = async () => {
    if (publishing || selectedIds.size === 0) return

    const targets = forms.filter((form) => selectedIds.has(form.id))
    if (targets.length === 0) return

    setPublishing(true)
    try {
      const settled = await Promise.allSettled(
        targets.map((form) => formService.publish(form.form_key)),
      )

      const updates = new Map()
      const errors = []
      settled.forEach((result, index) => {
        if (result.status === 'fulfilled') updates.set(targets[index].id, result.value)
        else errors.push(getErrorMessage(result.reason))
      })

      if (updates.size > 0) {
        setForms((prev) =>
          prev.map((form) => (updates.has(form.id) ? { ...form, ...updates.get(form.id) } : form)),
        )
      }

      if (errors.length === 0) {
        if (updates.size === 1) {
          setSelectedIds(new Set())
          const [single] = [...updates.values()]
          setPublishedForm(single)
        } else {
          showToast(`Published ${updates.size} form(s)`)
          setSelectedIds(new Set())
        }
      } else if (updates.size > 0) {
        showToast(
          `Published ${updates.size} form(s); ${errors.length} could not be published: ${errors[0]}`,
        )
      } else {
        showToast(errors[0])
      }
    } finally {
      setPublishing(false)
    }
  }

  // Action: Unpublish Form (closes it, preserving history).
  const handleUnpublish = async (form) => {
    setActiveMenuId(null)
    try {
      const updated = await formService.unpublish(form.form_key)
      setForms((prev) => prev.map((f) => (f.id === form.id ? { ...f, ...updated } : f)))
      showToast(`Closed "${updated.form_name}"`)
    } catch (error) {
      showToast(getErrorMessage(error))
    }
  }

  // Action: Delete Form
  const confirmDeleteForm = async () => {
    if (!deleteForm) return
    const target = deleteForm
    try {
      await formService.remove(target.form_key)
      setForms((prev) => prev.filter((f) => f.id !== target.id))
      setSelectedIds((prev) => {
        const next = new Set(prev)
        next.delete(target.id)
        return next
      })
      showToast(`Form "${target.form_name}" removed.`)
      setDeleteForm(null)
    } catch (error) {
      showToast(getErrorMessage(error))
    }
  }

  // Action: Batch Close
  const handleBatchClose = async () => {
    const ids = [...selectedIds]
    try {
      await formService.setStatuses(ids, 'CLOSED')
      setForms((prev) => prev.map((f) => (selectedIds.has(f.id) ? { ...f, status: 'CLOSED' } : f)))
      showToast(`Marked ${ids.length} form(s) as CLOSED`)
      setSelectedIds(new Set())
    } catch (error) {
      showToast(getErrorMessage(error))
    }
  }

  // Action: Batch Export CSV
  const handleExportCSV = () => {
    const formsToExport =
      selectedIds.size > 0 ? forms.filter((f) => selectedIds.has(f.id)) : filteredForms

    const headers = ['Form Name', 'Key', 'Type', 'Status', 'Fields', 'Responses', 'Closes']
    const rows = formsToExport.map((f) => [
      `"${f.form_name.replace(/"/g, '""')}"`,
      f.form_key,
      f.form_type,
      f.status,
      f.field_count,
      f.response_count,
      f.closing_time ? `"${formatDate(f.closing_time)}"` : 'N/A',
    ])

    const csvContent = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n')
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.setAttribute('download', `austrc_forms_${new Date().toISOString().slice(0, 10)}.csv`)
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    showToast(`Exported ${formsToExport.length} form(s) to CSV`)
  }

  // Action: Quick Form Creation — creates a draft, then opens the builder.
  const handleCreateFormSubmit = async (e) => {
    e.preventDefault()
    if (!newFormData.name.trim() || submitting) return

    setSubmitting(true)
    try {
      const created = await formService.create({
        form_key: newFormData.key.trim() || undefined,
        form_name: newFormData.name.trim(),
        form_type: newFormData.type,
        form_description: newFormData.description.trim() || null,
        status: 'DRAFT',
        opening_time: new Date().toISOString(),
        closing_time: newFormData.closing_time || null,
        fields: [],
      })

      setForms((prev) => [created, ...prev])
      setIsCreateModalOpen(false)
      setNewFormData((prev) => ({
        ...prev,
        name: '',
        key: '',
        description: '',
        closing_time: defaultApplicationDeadline(),
      }))
      showToast(`Form "${created.form_name}" created as a draft`)
      navigate(`/administration/forms/${created.form_key}/builder`)
    } catch (error) {
      showToast(getErrorMessage(error))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <section className="space-y-5 animate-page-enter">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-70 flex items-center gap-2.5 rounded-md border border-brand-500/40 bg-surface-2/95 px-4 py-3 font-sans text-xs text-ink shadow-lg backdrop-blur-md transition-all duration-base">
          <span className="grid size-5 place-items-center rounded-full bg-brand-500/20 text-brand-400">
            <Check className="size-3" />
          </span>
          <span className="font-medium">{toastMessage}</span>
          <button
            type="button"
            onClick={() => setToastMessage(null)}
            className="ml-2 text-subtle hover:text-ink"
            aria-label="Dismiss toast"
          >
            <X className="size-3.5" />
          </button>
        </div>
      )}

      {/* Page Header */}
      <header className="flex flex-wrap items-start justify-between gap-4 border-b border-edge pb-5">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5">
            <div className="grid size-8 place-items-center rounded-sm border border-brand-500/30 bg-surface-2 text-brand-400">
              <FileText className="size-4.5" />
            </div>
            <h1 className="font-display text-2xl font-bold tracking-tight text-ink">
              Form Management
            </h1>
          </div>
          <p className="max-w-2xl text-xs text-subtle">
            Design dynamic recruitment and workshop forms, inspect submissions, and orchestrate
            member intake.
          </p>
        </div>

        {/* Global Action Buttons */}
        <div className="flex items-center gap-2.5">
          <Button
            variant="secondary"
            size="sm"
            onClick={handleExportCSV}
            title="Export forms catalog as CSV"
            className="text-xs"
          >
            <Download className="size-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Export CSV</span>
          </Button>

          <Button
            variant="secondary"
            size="sm"
            onClick={handlePublishSelected}
            loading={publishing}
            disabled={selectedIds.size === 0}
            title={
              selectedIds.size === 0
                ? 'Select one or more forms to publish'
                : `Publish ${selectedIds.size} selected form(s)`
            }
            className="text-xs"
          >
            <Rocket className="size-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Publish</span>
          </Button>

          {/* Primary Create Button (Preserving original brand gradient & glow) */}
          <Button
            onClick={() => {
              setNewFormData((prev) => ({ ...prev, closing_time: defaultApplicationDeadline() }))
              setIsCreateModalOpen(true)
            }}
            size="sm"
            className="bg-gradient-to-r from-brand-700 to-brand-500 text-white shadow-sm shadow-brand-700/30 hover:from-brand-600 hover:to-brand-400"
          >
            <Plus className="size-4" aria-hidden="true" />
            <span>Create Form</span>
          </Button>
        </div>
      </header>

      {/* Control Toolbar: Status Tabs + View Mode */}
      <div className="space-y-3 rounded-md border border-edge bg-surface-1 p-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Status Tabs (Preserving approved gradient for active state) */}
          <div
            role="tablist"
            aria-label="Filter forms by status"
            className="flex flex-wrap items-center gap-1 rounded-md border border-edge bg-surface-2/60 p-1"
          >
            {STATUS_FILTERS.map((tab) => {
              const isActive = filter === tab.key
              return (
                <button
                  key={tab.key}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setFilter(tab.key)}
                  className={cn(
                    'flex h-7.5 items-center gap-1.5 px-3 text-xs font-medium transition-all duration-base ease-standard',
                    isActive
                      ? 'rounded-md bg-gradient-to-r from-brand-700 to-brand-500 text-white shadow-sm shadow-brand-700/30'
                      : 'text-subtle hover:text-ink hover:bg-surface-3',
                  )}
                >
                  <span>{tab.label}</span>
                  <span
                    className={cn(
                      'rounded-sm px-1.5 py-0.2 font-mono text-[10px]',
                      isActive ? 'bg-white/20 text-white' : 'bg-surface-3 text-faint',
                    )}
                  >
                    {getTabCount(tab.key)}
                  </span>
                </button>
              )
            })}
          </div>

          {/* View Mode Toggle: Grid vs List */}
          <div className="flex items-center gap-1 rounded-md border border-edge bg-surface-2/60 p-1">
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              aria-label="Grid view"
              className={cn(
                'flex size-7 items-center justify-center transition-colors',
                viewMode === 'grid'
                  ? 'rounded-md bg-surface-3 text-ink border border-edge-subtle'
                  : 'text-faint hover:text-muted',
              )}
            >
              <Grid className="size-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              aria-label="List view"
              className={cn(
                'flex size-7 items-center justify-center transition-colors',
                viewMode === 'list'
                  ? 'rounded-md bg-surface-3 text-ink border border-edge-subtle'
                  : 'text-faint hover:text-muted',
              )}
            >
              <List className="size-3.5" />
            </button>
          </div>
        </div>

        {/* Batch Operations Bar (When multiple forms are checked) */}
        {selectedIds.size > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded border border-brand-500/30 bg-brand-500/10 px-3 py-2 text-xs text-ink animate-fade-in">
            <div className="flex items-center gap-2">
              <span className="font-mono text-brand-300 font-semibold">{selectedIds.size}</span>
              <span>form(s) selected</span>
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="secondary"
                size="sm"
                onClick={handleBatchClose}
                className="h-7 text-xs px-2.5"
              >
                Mark Closed
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={handleExportCSV}
                className="h-7 text-xs px-2.5"
              >
                Export Selected
              </Button>
              <button
                type="button"
                onClick={() => setSelectedIds(new Set())}
                className="text-subtle hover:text-ink text-xs ml-1"
              >
                Clear
              </button>
            </div>
          </div>
        )}
      </div>

      {loading && <Loader label="Loading forms" />}

      {/* Load failure keeps the page actionable instead of showing an empty catalog. */}
      {!loading && loadError && (
        <div className="flex flex-col items-center justify-center rounded-md border border-danger/40 bg-danger/10 px-6 py-14 text-center">
          <span className="grid size-12 place-items-center rounded-full border border-danger/40 bg-danger/15 text-danger">
            <AlertTriangle className="size-5" aria-hidden="true" />
          </span>
          <p className="mt-4 text-sm font-semibold text-ink">Forms could not be loaded</p>
          <p className="mt-1 max-w-sm text-xs text-subtle">{loadError}</p>
          <Button variant="secondary" size="sm" onClick={loadForms} className="mt-4 text-xs">
            Retry
          </Button>
        </div>
      )}

      {/* Forms Listing: Grid View */}
      {!loading && !loadError && viewMode === 'grid' && filteredForms.length > 0 && (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {filteredForms.map((form) => {
            const builderPath = `/administration/forms/${form.form_key}/builder`
            const responsesPath = `/administration/forms/${form.form_key}/responses`
            const isSelected = selectedIds.has(form.id)

            return (
              <article
                key={form.id}
                className={cn(
                  'group relative flex flex-col justify-between rounded-md border bg-surface-1 p-4 transition-all duration-base ease-standard hover:border-brand-500/40 hover:bg-surface-2',
                  isSelected ? 'border-brand-500/60 bg-surface-2/80' : 'border-edge',
                )}
              >
                {/* Card Top: Checkbox, Status Badge & Dropdown Actions */}
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <input
                      type="checkbox"
                      checked={isSelected}
                      onChange={() => handleToggleSelect(form.id)}
                      className="size-3.5 rounded border-edge bg-surface-2 text-brand-500 focus:ring-brand-500 cursor-pointer"
                      aria-label={`Select ${form.form_name}`}
                    />

                    <div className="flex items-center gap-1.5">
                      <Badge
                        variant={
                          form.status === 'ACTIVE'
                            ? 'success'
                            : form.status === 'CLOSED'
                              ? 'neutral'
                              : 'warning'
                        }
                        dot={form.status === 'ACTIVE'}
                        pulse={form.status === 'ACTIVE'}
                      >
                        {form.status}
                      </Badge>

                      {/* Dropdown Menu Trigger */}
                      <div
                        className="relative"
                        ref={activeMenuId === form.id ? openMenuRef : undefined}
                      >
                        <button
                          type="button"
                          onClick={() =>
                            setActiveMenuId(activeMenuId === form.id ? null : form.id)
                          }
                          aria-label="More actions"
                          className="grid size-7 place-items-center rounded text-subtle hover:bg-surface-3 hover:text-ink"
                        >
                          <MoreVertical className="size-3.5" />
                        </button>

                        {/* Context Dropdown Popover */}
                        {activeMenuId === form.id && (
                          <div className="absolute right-0 top-8 z-50 w-44 rounded-md border border-edge bg-surface-2 p-1 shadow-lg animate-sheet-in">
                            <button
                              type="button"
                              onClick={() => {
                                setPreviewForm(form)
                                setActiveMenuId(null)
                              }}
                              className="flex w-full items-center gap-2 rounded px-2.5 py-1.5 text-xs text-ink hover:bg-surface-3"
                            >
                              <Eye className="size-3.5 text-brand-400" />
                              <span>Quick Preview</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setActiveMenuId(null)
                                setPublishedForm({
                                  form_key: form.form_key,
                                  form_name: form.form_name,
                                })
                              }}
                              className="flex w-full items-center gap-2 rounded px-2.5 py-1.5 text-xs text-ink hover:bg-surface-3"
                            >
                              <Share2 className="size-3.5 text-info" />
                              <span>Copy Public Link</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDuplicateForm(form)}
                              className="flex w-full items-center gap-2 rounded px-2.5 py-1.5 text-xs text-ink hover:bg-surface-3"
                            >
                              <CopyPlus className="size-3.5 text-muted" />
                              <span>Duplicate Form</span>
                            </button>
                            {form.status === 'ACTIVE' && (
                              <button
                                type="button"
                                onClick={() => handleUnpublish(form)}
                                className="flex w-full items-center gap-2 rounded px-2.5 py-1.5 text-xs text-ink hover:bg-surface-3"
                              >
                                <EyeOff className="size-3.5 text-warning" />
                                <span>Unpublish form</span>
                              </button>
                            )}
                            <div className="my-1 border-t border-edge-subtle" />
                            <button
                              type="button"
                              onClick={() => {
                                setDeleteForm(form)
                                setActiveMenuId(null)
                              }}
                              className="flex w-full items-center gap-2 rounded px-2.5 py-1.5 text-xs text-danger hover:bg-danger/10"
                            >
                              <Trash2 className="size-3.5" />
                              <span>Delete Form</span>
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Form Title */}
                <div className="mt-3">
                  <h3 className="truncate font-display text-sm font-semibold text-ink group-hover:text-brand-300 transition-colors">
                    {form.form_name}
                  </h3>
                  <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-subtle">
                    {form.form_description || 'No description provided.'}
                  </p>
                </div>

                {/* Card Middle: Telemetry Data */}
                <div className="my-4 rounded border border-edge-subtle bg-surface-2/40 p-2.5">
                  <div className="grid grid-cols-3 gap-2 text-center">
                    <div>
                      <p className="text-sm font-bold text-ink">{form.field_count}</p>
                      <p className="text-[10px] uppercase tracking-wider text-faint">Fields</p>
                    </div>
                    <div>
                      <p className="text-sm font-bold text-brand-300">
                        {form.response_count.toLocaleString()}
                      </p>
                      <p className="text-[10px] uppercase tracking-wider text-faint">Responses</p>
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-ink">
                        {form.status === 'ACTIVE'
                          ? formatDate(form.closing_time)
                          : formatDate(form.opening_time)}
                      </p>
                      <p className="text-[10px] uppercase tracking-wider text-faint">
                        {form.status === 'ACTIVE' ? 'Closes' : 'Opened'}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Card Bottom Actions: Preserving Approved Button Colors */}
                <div className="flex items-center gap-2">
                  {/* Secondary Action: Responses */}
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

                  {/* Primary Action: Edit Builder (Preserving Approved Brand Gradient) */}
                  <Button
                    to={builderPath}
                    variant="primary"
                    size="sm"
                    className="flex-1 text-xs bg-gradient-to-r from-brand-700 to-brand-500 text-white shadow-sm shadow-brand-700/30 hover:from-brand-600 hover:to-brand-400"
                    title={`Open ${form.form_name} in the form builder`}
                  >
                    <SlidersHorizontal className="size-3.5" aria-hidden="true" />
                    <span>Edit</span>
                  </Button>
                </div>
              </article>
            )
          })}
        </div>
      )}

      {/* Forms Listing: Dense List / Table View */}
      {!loading && !loadError && viewMode === 'list' && filteredForms.length > 0 && (
        <div className="overflow-x-auto rounded-md border border-edge bg-surface-1">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-edge bg-surface-2/60 text-faint font-mono uppercase text-[10px] tracking-wider">
                <th className="py-3 pl-4 pr-2 w-8">
                  <input
                    type="checkbox"
                    checked={
                      filteredForms.length > 0 && selectedIds.size === filteredForms.length
                    }
                    onChange={handleSelectAll}
                    className="size-3.5 rounded border-edge bg-surface-2 text-brand-500 cursor-pointer"
                    aria-label="Select all forms"
                  />
                </th>
                <th className="py-3 px-3">Form Identity</th>
                <th className="py-3 px-3">Type</th>
                <th className="py-3 px-3">Status</th>
                <th className="py-3 px-3 text-center">Fields</th>
                <th className="py-3 px-3 text-right">Responses</th>
                <th className="py-3 px-3">Timeline</th>
                <th className="py-3 pr-4 pl-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-edge-subtle">
              {filteredForms.map((form) => {
                const builderPath = `/administration/forms/${form.form_key}/builder`
                const responsesPath = `/administration/forms/${form.form_key}/responses`
                const isSelected = selectedIds.has(form.id)

                return (
                  <tr
                    key={form.id}
                    className={cn(
                      'transition-colors hover:bg-surface-2/80',
                      isSelected && 'bg-surface-2/50',
                    )}
                  >
                    <td className="py-3 pl-4 pr-2">
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => handleToggleSelect(form.id)}
                        className="size-3.5 rounded border-edge bg-surface-2 text-brand-500 cursor-pointer"
                        aria-label={`Select ${form.form_name}`}
                      />
                    </td>
                    <td className="py-3 px-3">
                      <div className="min-w-0">
                        <Link
                          to={builderPath}
                          className="font-medium text-ink hover:text-brand-300 font-display transition-colors"
                        >
                          {form.form_name}
                        </Link>
                        <div className="flex items-center gap-1.5 mt-0.5">
                          <code className="text-[10px] font-mono text-faint">{form.form_key}</code>
                          <button
                            type="button"
                            onClick={() =>
                              setPublishedForm({
                                form_key: form.form_key,
                                form_name: form.form_name,
                              })
                            }
                            title="Copy link"
                            className="text-faint hover:text-ink"
                          >
                            <Copy className="size-2.5" />
                          </button>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-3">
                      <span className="rounded bg-surface-2 border border-edge px-2 py-0.5 font-mono text-[10px] text-brand-300">
                        {form.form_type}
                      </span>
                    </td>
                    <td className="py-3 px-3">
                      <Badge
                        variant={
                          form.status === 'ACTIVE'
                            ? 'success'
                            : form.status === 'CLOSED'
                              ? 'neutral'
                              : 'warning'
                        }
                        dot={form.status === 'ACTIVE'}
                      >
                        {form.status}
                      </Badge>
                    </td>
                    <td className="py-3 px-3 text-center font-mono font-medium text-ink">
                      {form.field_count}
                    </td>
                    <td className="py-3 px-3 text-right">
                      <span className="font-mono font-semibold text-brand-400">
                        {form.response_count.toLocaleString()}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-subtle font-mono text-[11px]">
                      {form.status === 'ACTIVE' ? (
                        <span>Closes {formatDate(form.closing_time)}</span>
                      ) : (
                        <span>Closed</span>
                      )}
                    </td>
                    <td className="py-3 pr-4 pl-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <Button
                          to={responsesPath}
                          variant="secondary"
                          size="sm"
                          className="h-7 text-xs px-2.5"
                          title="View Responses"
                        >
                          <Inbox className="size-3" />
                          <span className="hidden sm:inline">Responses</span>
                        </Button>
                        <Button
                          to={builderPath}
                          variant="primary"
                          size="sm"
                          className="h-7 text-xs px-2.5 bg-gradient-to-r from-brand-700 to-brand-500 text-white shadow-sm shadow-brand-700/30"
                          title="Edit in builder"
                        >
                          <SlidersHorizontal className="size-3" />
                          <span className="hidden sm:inline">Edit</span>
                        </Button>
                        <button
                          type="button"
                          onClick={() => setPreviewForm(form)}
                          title="Quick preview"
                          className="grid size-7 place-items-center rounded border border-edge bg-surface-2 text-subtle hover:text-ink hover:border-edge-strong"
                        >
                          <Eye className="size-3" />
                        </button>
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Empty State */}
      {!loading && !loadError && filteredForms.length === 0 && (
        <div className="flex flex-col items-center justify-center rounded-md border border-dashed border-edge bg-surface-1/40 px-6 py-16 text-center">
          <span className="grid size-12 place-items-center rounded-full border border-edge bg-surface-2 text-faint">
            <FileText className="size-5" aria-hidden="true" />
          </span>
          <p className="mt-4 text-sm font-semibold text-muted">No matching forms discovered</p>
          <p className="mt-1 max-w-sm text-xs text-subtle">
            {filter !== 'ALL'
              ? 'Reset the status filter to see every form.'
              : 'Create a new dynamic form to begin collecting member applications or workshop registrations.'}
          </p>

          <div className="mt-4 flex items-center gap-2">
            {filter !== 'ALL' && (
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setFilter('ALL')}
                className="text-xs"
              >
                Reset Filters
              </Button>
            )}

            <Button
              onClick={() => setIsCreateModalOpen(true)}
              variant="primary"
              size="sm"
              className="text-xs bg-gradient-to-r from-brand-700 to-brand-500 text-white shadow-sm shadow-brand-700/30"
            >
              <Plus className="size-3.5" aria-hidden="true" />
              <span>Create Form</span>
            </Button>
          </div>
        </div>
      )}

      {/* Modal 1: Create Form */}
      <Modal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        title="Create New Form"
        size="lg"
      >
        <div className="space-y-5">
          {/* Form Configuration Inputs */}
          <form onSubmit={handleCreateFormSubmit} className="space-y-3.5">
            <div>
              <label className="block text-xs font-medium text-muted">
                Form Title <span className="text-danger">*</span>
              </label>
              <input
                type="text"
                required
                value={newFormData.name}
                onChange={(e) => setNewFormData({ ...newFormData, name: e.target.value })}
                placeholder="e.g. Sub-Executive Recruitment 2026"
                className="mt-1 h-9 w-full rounded-md border border-edge bg-surface-1 px-3 text-xs text-ink placeholder:text-faint outline-none focus:border-brand-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-muted" htmlFor="create-deadline">
                Application Deadline
              </label>
              <DateTimeInput
                id="create-deadline"
                value={newFormData.closing_time}
                onChange={(iso) => setNewFormData((prev) => ({ ...prev, closing_time: iso }))}
                className="mt-1"
                inputClassName="h-9 w-full rounded-md border border-edge bg-surface-1 px-3 text-xs text-ink placeholder:text-faint outline-none focus:border-brand-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-muted">Description & Purpose</label>
              <textarea
                rows={2}
                value={newFormData.description}
                onChange={(e) => setNewFormData({ ...newFormData, description: e.target.value })}
                placeholder="Brief summary shown to applicants..."
                className="mt-1 w-full rounded-md border border-edge bg-surface-1 p-2.5 text-xs text-ink placeholder:text-faint outline-none focus:border-brand-500"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setIsCreateModalOpen(false)}
                className="text-xs"
              >
                Cancel
              </Button>
<Button
          type="submit"
          variant="primary"
          size="sm"
          loading={submitting}
          disabled={!newFormData.name.trim()}
          className="text-xs bg-gradient-to-r from-brand-700 to-brand-500 text-white shadow-sm shadow-brand-700/30"
        >
          <Plus className="size-3.5" />
          <span>Initialize & Edit</span>
        </Button>
            </div>
          </form>
        </div>
      </Modal>

      {/* Publish success — shows the public fill link */}
      <PublishSuccessModal
        formKey={publishedForm?.form_key}
        formName={publishedForm?.form_name}
        onClose={() => setPublishedForm(null)}
      />

      {/* Modal 2: Quick Form Preview */}
      {previewForm && (
        <Modal
          isOpen={Boolean(previewForm)}
          onClose={() => setPreviewForm(null)}
          title={`Quick Preview: ${previewForm.form_name}`}
          size="md"
        >
          <div className="space-y-4 text-xs">
            <div className="flex items-center justify-between border-b border-edge pb-3">
              <div>
                <p className="font-mono text-faint text-[10px]">IDENTIFIER KEY</p>
                <p className="font-mono text-brand-300 font-semibold">{previewForm.form_key}</p>
              </div>
              <Badge variant={previewForm.status === 'ACTIVE' ? 'success' : 'neutral'}>
                {previewForm.status}
              </Badge>
            </div>

            <div>
              <p className="font-mono text-faint text-[10px]">DESCRIPTION</p>
              <p className="mt-1 text-ink text-xs leading-relaxed">
                {previewForm.form_description || 'No description provided.'}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3 rounded bg-surface-1 p-3 border border-edge-subtle">
              <div>
                <p className="text-faint text-[10px] uppercase font-mono">Total Fields</p>
                <p className="text-base font-bold text-ink mt-0.5">{previewForm.field_count}</p>
              </div>
              <div>
                <p className="text-faint text-[10px] uppercase font-mono">Responses Received</p>
                <p className="text-base font-bold text-brand-400 mt-0.5">
                  {previewForm.response_count.toLocaleString()}
                </p>
              </div>
            </div>

            <div className="space-y-1">
              <p className="font-mono text-faint text-[10px]">TIMELINE WINDOW</p>
              <div className="flex items-center gap-2 text-subtle">
                <Calendar className="size-3.5 text-brand-400" />
                <span>
                  {formatDate(previewForm.opening_time)} → {formatDate(previewForm.closing_time)}
                </span>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-edge pt-4">
              <Button
                variant="secondary"
                size="sm"
                onClick={() =>
                  setPublishedForm({
                    form_key: previewForm.form_key,
                    form_name: previewForm.form_name,
                  })
                }
                className="text-xs"
              >
                <Share2 className="size-3.5" />
                <span>Share Link</span>
              </Button>
              <Button
                to={`/administration/forms/${previewForm.form_key}/builder`}
                variant="primary"
                size="sm"
                className="text-xs bg-gradient-to-r from-brand-700 to-brand-500 text-white shadow-sm shadow-brand-700/30"
              >
                <SlidersHorizontal className="size-3.5" />
                <span>Open in Builder</span>
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {/* Modal 3: Delete Confirmation */}
      {deleteForm && (
        <Modal
          isOpen={Boolean(deleteForm)}
          onClose={() => setDeleteForm(null)}
          title="Confirm Form Deletion"
          size="sm"
        >
          <div className="space-y-4 text-xs">
            <div className="flex items-start gap-3 rounded border border-danger/30 bg-danger/10 p-3 text-danger">
              <AlertTriangle className="size-5 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-white">Irreversible Operation</p>
                <p className="mt-1 text-[11px] text-danger-200 text-subtle">
                  Are you sure you want to delete{' '}
                  <strong className="text-white">"{deleteForm.form_name}"</strong>? This will remove
                  the form definition and disconnect access to {deleteForm.response_count}{' '}
                  submission(s).
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-edge pt-3">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setDeleteForm(null)}
                className="text-xs"
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant="danger"
                size="sm"
                onClick={confirmDeleteForm}
                className="text-xs"
              >
                <Trash2 className="size-3.5" />
                <span>Delete Form</span>
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </section>
  )
}

export default FormManagement
