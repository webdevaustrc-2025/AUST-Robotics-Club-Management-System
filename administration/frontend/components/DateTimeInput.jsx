import { useEffect, useRef, useState } from 'react'
import { Calendar } from 'lucide-react'

/**
 * Deadline input that always presents the date as day/month/year (DD/MM/YYYY).
 *
 * The visible text field enforces the DD/MM/YYYY order, while a hidden native
 * date input behind the calendar button still opens the browser's date picker.
 * The component exposes a single ISO timestamp value via `onChange`.
 */
function pad(value) {
  return String(value).padStart(2, '0')
}

function formatDateText(iso) {
  if (!iso) return ''
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  return `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()}`
}

function formatTimeText(iso) {
  if (!iso) return ''
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  return `${pad(date.getHours())}:${pad(date.getMinutes())}`
}

function parseDateText(text) {
  const match = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec((text || '').trim())
  if (!match) return null
  const day = Number(match[1])
  const month = Number(match[2])
  const year = Number(match[3])
  const date = new Date(year, month - 1, day)
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) {
    return null
  }
  return { day, month, year }
}

/** Native `date` inputs always use YYYY-MM-DD regardless of locale. */
function toDateInputValue(parts) {
  return parts ? `${parts.year}-${pad(parts.month)}-${pad(parts.day)}` : ''
}

function combineToIso(parts, timeText) {
  if (!parts) return null
  const [hour, minute] = (timeText || '23:59').split(':').map(Number)
  const date = new Date(
    parts.year,
    parts.month - 1,
    parts.day,
    Number.isFinite(hour) ? hour : 0,
    Number.isFinite(minute) ? minute : 0,
    0,
    0,
  )
  return Number.isNaN(date.getTime()) ? null : date.toISOString()
}

function DateTimeInput({ id, value, onChange, className, inputClassName }) {
  const [dateText, setDateText] = useState(() => formatDateText(value))
  const [timeText, setTimeText] = useState(() => formatTimeText(value) || '23:59')
  const focusedRef = useRef(false)

  // Adopt external changes (e.g. a new default) unless the user is mid-edit.
  useEffect(() => {
    if (focusedRef.current) return
    setDateText(formatDateText(value))
    setTimeText(formatTimeText(value) || '23:59')
  }, [value])

  const emit = (nextDateText, nextTimeText) => {
    onChange(combineToIso(parseDateText(nextDateText), nextTimeText))
  }

  const handleDateChange = (event) => {
    const next = event.target.value
    setDateText(next)
    emit(next, timeText)
  }

  const handleTimeChange = (event) => {
    const next = event.target.value
    setTimeText(next)
    emit(dateText, next)
  }

  const handleNativeDateChange = (event) => {
    const [year, month, day] = event.target.value.split('-').map(Number)
    if (!year || !month || !day) return
    const next = `${pad(day)}/${pad(month)}/${pad(year)}`
    setDateText(next)
    emit(next, timeText)
  }

  const handleDateBlur = () => {
    focusedRef.current = false
    const parts = parseDateText(dateText)
    if (parts) setDateText(formatDateText(combineToIso(parts, timeText)))
  }

  return (
    <div className={`flex w-full gap-2 ${className || ''}`}>
      <div className="relative min-w-0 flex-1">
        <input
          id={id}
          type="text"
          inputMode="numeric"
          placeholder="DD/MM/YYYY"
          value={dateText}
          onChange={handleDateChange}
          onFocus={() => {
            focusedRef.current = true
          }}
          onBlur={handleDateBlur}
          style={{ paddingRight: '2.25rem' }}
          className={inputClassName}
        />
        <label
          className="absolute inset-y-0 right-0 grid w-9 cursor-pointer place-items-center text-subtle transition-colors hover:text-brand-400"
          aria-label="Open date picker"
        >
          <Calendar className="size-4" aria-hidden="true" />
          <input
            type="date"
            tabIndex={-1}
            aria-hidden="true"
            value={toDateInputValue(parseDateText(dateText))}
            onChange={handleNativeDateChange}
            className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
          />
        </label>
      </div>
      <div className="w-28 shrink-0">
        <input
          type="time"
          aria-label="Deadline time"
          value={timeText}
          onChange={handleTimeChange}
          onFocus={() => {
            focusedRef.current = true
          }}
          onBlur={() => {
            focusedRef.current = false
          }}
          className={inputClassName}
        />
      </div>
    </div>
  )
}

export default DateTimeInput
