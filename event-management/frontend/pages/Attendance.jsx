import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import Button from '../../../shared-features/frontend/components/Button.jsx'
import Badge from '../../../shared-features/frontend/components/Badge.jsx'
import Loader from '../../../shared-features/frontend/components/Loader.jsx'

const MOCK_PARTICIPANTS = [
  { registration_id: '1', name: 'Arafat Hossain', status: 'PRESENT' },
  { registration_id: '2', name: 'Nusrat Jahan', status: 'PENDING' },
  { registration_id: '3', name: 'Tanvir Ahmed', status: 'ABSENT' },
  { registration_id: '4', name: 'Sadia Rahman', status: 'PENDING' },
]

const STATUS_VARIANT = {
  PRESENT: 'success',
  PENDING: 'warning',
  ABSENT: 'danger',
}

function Attendance() {
  const { eventId } = useParams()
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [participants, setParticipants] = useState([])

  useEffect(() => {
    // Simulated fetch — replace with real API call later.
    const timer = setTimeout(() => {
      try {
        setParticipants(MOCK_PARTICIPANTS)
      } catch {
        setError('Failed to load attendance list.')
      } finally {
        setLoading(false)
      }
    }, 400)
    return () => clearTimeout(timer)
  }, [eventId])

  return (
    <section className="animate-rise">
      <header className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="font-mono text-xs uppercase tracking-[0.16em] text-brand-400">
            Event #{eventId}
          </span>
          <h1 className="mt-2 text-3xl">Attendance</h1>
          <p className="mt-1 text-muted">
            Mark participants present for this session.
          </p>
        </div>
        <Button variant="secondary" size="md">
          Export list
        </Button>
      </header>

      {loading && (
        <div className="grid place-items-center py-20">
          <Loader label="Loading attendance" />
        </div>
      )}

      {!loading && error && (
        <div className="rounded-md border border-danger/30 bg-danger/10 p-6 text-danger">
          {error}
        </div>
      )}

      {!loading && !error && participants.length === 0 && (
        <div className="rounded-md border border-edge bg-surface-1 p-10 text-center">
          <p className="text-muted">No participants registered yet.</p>
        </div>
      )}

      {!loading && !error && participants.length > 0 && (
        <ul className="divide-y divide-edge rounded-md border border-edge bg-surface-1">
          {participants.map((p) => (
            <li
              key={p.registration_id}
              className="flex flex-wrap items-center justify-between gap-4 p-4 transition-colors duration-fast ease-standard hover:bg-surface-2"
            >
              <div className="flex items-center gap-4">
                <span className="text-ink">{p.name}</span>
                <Badge variant={STATUS_VARIANT[p.status] ?? 'neutral'} dot>
                  {p.status}
                </Badge>
              </div>
              <Button variant="ghost" size="sm">
                Mark present
              </Button>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

export default Attendance