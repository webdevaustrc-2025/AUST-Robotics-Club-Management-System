import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import Button from '../../../shared-features/frontend/components/Button.jsx'
import Badge from '../../../shared-features/frontend/components/Badge.jsx'
import Loader from '../../../shared-features/frontend/components/Loader.jsx'

const MOCK_RESULTS = [
  { result_id: '1', participant: 'Arafat Hossain', score: 92, position: 1, status: 'PUBLISHED' },
  { result_id: '2', participant: 'Nusrat Jahan', score: 88, position: 2, status: 'PUBLISHED' },
  { result_id: '3', participant: 'Tanvir Ahmed', score: 85, position: 3, status: 'DRAFT' },
  { result_id: '4', participant: 'Sadia Rahman', score: 79, position: 4, status: 'DRAFT' },
]

const STATUS_VARIANT = {
  PUBLISHED: 'success',
  DRAFT: 'neutral',
  REVISED: 'warning',
}

function ResultManagement() {
  const { eventId } = useParams()
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [results, setResults] = useState([])

  useEffect(() => {
    // Simulated fetch — replace with real API call later.
    const timer = setTimeout(() => {
      try {
        setResults(MOCK_RESULTS)
      } catch {
        setError('Failed to load results.')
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
          <h1 className="mt-2 text-3xl">Results</h1>
          <p className="mt-1 text-muted">
            Enter, review, and publish competition results.
          </p>
        </div>
        <Button variant="primary" size="md">
          Publish results
        </Button>
      </header>

      {loading && (
        <div className="grid place-items-center py-20">
          <Loader label="Loading results" />
        </div>
      )}

      {!loading && error && (
        <div className="rounded-md border border-danger/30 bg-danger/10 p-6 text-danger">
          {error}
        </div>
      )}

      {!loading && !error && results.length === 0 && (
        <div className="rounded-md border border-edge bg-surface-1 p-10 text-center">
          <p className="text-muted">No results recorded yet.</p>
        </div>
      )}

      {!loading && !error && results.length > 0 && (
        <div className="overflow-hidden rounded-md border border-edge bg-surface-1">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-edge bg-surface-2">
              <tr className="font-mono text-xs uppercase tracking-[0.08em] text-subtle">
                <th className="px-4 py-3">Position</th>
                <th className="px-4 py-3">Participant</th>
                <th className="px-4 py-3">Score</th>
                <th className="px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-edge">
              {results.map((row) => (
                <tr
                  key={row.result_id}
                  className="transition-colors duration-fast ease-standard hover:bg-surface-2"
                >
                  <td className="px-4 py-3 font-mono text-muted">#{row.position}</td>
                  <td className="px-4 py-3 text-ink">{row.participant}</td>
                  <td className="px-4 py-3 text-muted">{row.score}</td>
                  <td className="px-4 py-3">
                    <Badge variant={STATUS_VARIANT[row.status] ?? 'neutral'}>
                      {row.status}
                    </Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}

export default ResultManagement