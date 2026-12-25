import { useEffect, useState } from 'react';

const API_BASE = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api';
const NOTIFICATIONS_ENDPOINT = `${API_BASE}/notifications`;

const NOTIFICATION_TYPES = [
  { value: 'REGISTRATION_CONFIRMATION', label: 'Registration Confirmation' },
  { value: 'REGISTRATION_APPROVAL', label: 'Registration Approval' },
  { value: 'COMPETITION_COMPLETION', label: 'Competition Completion' },
  { value: 'RESULT_PUBLICATION', label: 'Result Publication' },
  { value: 'CERTIFICATE_AVAILABILITY', label: 'Certificate Availability' },
];

const STATUS_OPTIONS = ['PENDING', 'QUEUED', 'SENT', 'FAILED'];

const STATUS_STYLES = {
  PENDING: 'bg-amber-100 text-amber-800 border-amber-200',
  QUEUED: 'bg-blue-100 text-blue-800 border-blue-200',
  SENT: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  FAILED: 'bg-rose-100 text-rose-800 border-rose-200',
};

export default function Notifications() {
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Filters
  const [filters, setFilters] = useState({
    event_id: '',
    status: '',
    notification_type: '',
  });

  // Create Trigger Form
  const [form, setForm] = useState({
    event_id: '',
    registration_id: '',
    notification_type: 'REGISTRATION_CONFIRMATION',
    reference: '',
  });

  const fetchNotifications = async (activeFilters = filters) => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      if (activeFilters.event_id) params.set('event_id', activeFilters.event_id);
      if (activeFilters.status) params.set('status', activeFilters.status);
      if (activeFilters.notification_type) {
        params.set('notification_type', activeFilters.notification_type);
      }

      const url = params.toString()
        ? `${NOTIFICATIONS_ENDPOINT}?${params.toString()}`
        : NOTIFICATIONS_ENDPOINT;

      const res = await fetch(url);
      const json = await res.json();

      if (!res.ok || !json.success) {
        throw new Error(json.message || 'Failed to load notification events.');
      }

      setNotifications(Array.isArray(json.data) ? json.data : []);
    } catch (err) {
      setError(err.message || 'Could not connect to the notification API.');
      setNotifications([]);
    } finally {
      setLoading(false);
    }
  };

   useEffect(() => {
    let ignore = false;

    const loadInitialNotifications = async () => {
      try {
        const res = await fetch(NOTIFICATIONS_ENDPOINT);
        const json = await res.json();

        if (!res.ok || !json.success) {
          throw new Error(json.message || 'Failed to load notification events.');
        }

        if (!ignore) {
          setNotifications(Array.isArray(json.data) ? json.data : []);
        }
      } catch (err) {
        if (!ignore) {
          setError(err.message || 'Could not connect to the notification API.');
          setNotifications([]);
        }
      } finally {
        if (!ignore) {
          setLoading(false);
        }
      }
    };

    loadInitialNotifications();

    return () => {
      ignore = true;
    };
  }, []);


  const handleCreateTrigger = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (!form.event_id || Number.isNaN(Number(form.event_id))) {
      setError('Please enter a valid Event ID.');
      return;
    }

    if (form.registration_id && Number.isNaN(Number(form.registration_id))) {
      setError('Registration ID must be a valid number.');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        event_id: Number(form.event_id),
        registration_id: form.registration_id ? Number(form.registration_id) : null,
        notification_type: form.notification_type,
        reference: form.reference.trim() || null,
      };

      const res = await fetch(NOTIFICATIONS_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = await res.json();

      if (!res.ok || !json.success) {
        const msg = json.errors?.length ? json.errors.join(' ') : json.message;
        throw new Error(msg || 'Failed to trigger notification event.');
      }

      setSuccess('Notification trigger created successfully.');
      setForm({
        event_id: form.event_id,
        registration_id: '',
        notification_type: form.notification_type,
        reference: '',
      });
      await fetchNotifications();
    } catch (err) {
      setError(err.message || 'Failed to create notification trigger.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleStatusUpdate = async (id, newStatus) => {
    setError('');
    setSuccess('');
    try {
      const res = await fetch(`${NOTIFICATIONS_ENDPOINT}/${id}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: newStatus }),
      });
      const json = await res.json();

      if (!res.ok || !json.success) {
        throw new Error(json.message || 'Failed to update status.');
      }

      setNotifications((prev) =>
        prev.map((item) =>
          item.notification_event_id === id ? json.data : item
        )
      );
      setSuccess(`Notification #${id} updated to ${newStatus}.`);
    } catch (err) {
      setError(err.message || 'Status update failed.');
    }
  };

  const formatDate = (value) => {
    if (!value) return '—';
    return new Date(value).toLocaleString();
  };

  return (
    <div className="max-w-6xl mx-auto p-6 space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Event Notifications</h1>
        <p className="text-sm text-slate-600 mt-1">
          Create and monitor module-level notification triggers for Shared/Core email delivery.
        </p>
      </div>

      {/* Alerts */}
      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}
      {success && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
          {success}
        </div>
      )}

      {/* Trigger Form */}
      <form
        onSubmit={handleCreateTrigger}
        className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-4"
      >
        <h2 className="text-base font-semibold text-slate-800">
          Trigger New Notification Event
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Event ID *
            </label>
            <input
              type="number"
              required
              value={form.event_id}
              onChange={(e) => setForm({ ...form, event_id: e.target.value })}
              placeholder="e.g. 1"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-slate-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Registration ID (optional)
            </label>
            <input
              type="number"
              value={form.registration_id}
              onChange={(e) =>
                setForm({ ...form, registration_id: e.target.value })
              }
              placeholder="e.g. 42"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-slate-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Notification Type *
            </label>
            <select
              value={form.notification_type}
              onChange={(e) =>
                setForm({ ...form, notification_type: e.target.value })
              }
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white focus:border-slate-500 focus:outline-none"
            >
              {NOTIFICATION_TYPES.map((type) => (
                <option key={type.value} value={type.value}>
                  {type.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Reference (optional)
            </label>
            <input
              type="text"
              value={form.reference}
              onChange={(e) => setForm({ ...form, reference: e.target.value })}
              placeholder="e.g. Round 1 Published"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-slate-500 focus:outline-none"
            />
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={submitting}
            className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-60"
          >
            {submitting ? 'Triggering...' : 'Create Trigger'}
          </button>
        </div>
      </form>

      {/* Filters */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3 items-end">
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Filter by Event ID
            </label>
            <input
              type="number"
              value={filters.event_id}
              onChange={(e) =>
                setFilters({ ...filters, event_id: e.target.value })
              }
              placeholder="All events"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-slate-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Filter by Type
            </label>
            <select
              value={filters.notification_type}
              onChange={(e) =>
                setFilters({ ...filters, notification_type: e.target.value })
              }
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white focus:border-slate-500 focus:outline-none"
            >
              <option value="">All types</option>
              {NOTIFICATION_TYPES.map((type) => (
                <option key={type.value} value={type.value}>
                  {type.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Filter by Status
            </label>
            <select
              value={filters.status}
              onChange={(e) =>
                setFilters({ ...filters, status: e.target.value })
              }
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white focus:border-slate-500 focus:outline-none"
            >
              <option value="">All statuses</option>
              {STATUS_OPTIONS.map((status) => (
                <option key={status} value={status}>
                  {status}
                </option>
              ))}
            </select>
          </div>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => fetchNotifications(filters)}
              className="flex-1 rounded-lg bg-slate-100 px-3 py-2 text-sm font-medium text-slate-800 hover:bg-slate-200"
            >
              Apply
            </button>
            <button
              type="button"
              onClick={() => {
                const cleared = { event_id: '', status: '', notification_type: '' };
                setFilters(cleared);
                fetchNotifications(cleared);
              }}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-600 hover:bg-slate-50"
            >
              Reset
            </button>
          </div>
        </div>
      </div>

      {/* History Table */}
      <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-600">
              <tr>
                <th className="px-4 py-3">ID</th>
                <th className="px-4 py-3">Event</th>
                <th className="px-4 py-3">Registration</th>
                <th className="px-4 py-3">Type</th>
                <th className="px-4 py-3">Reference</th>
                <th className="px-4 py-3">Message ID</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Triggered At</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={8} className="px-4 py-10 text-center text-slate-500">
                    Loading notification events...
                  </td>
                </tr>
              ) : notifications.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-10 text-center text-slate-500">
                    No notification events found.
                  </td>
                </tr>
              ) : (
                notifications.map((item) => (
                  <tr key={item.notification_event_id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-medium text-slate-900">
                      #{item.notification_event_id}
                    </td>
                    <td className="px-4 py-3 text-slate-700">{item.event_id}</td>
                    <td className="px-4 py-3 text-slate-700">
                      {item.registration_id ?? '—'}
                    </td>
                    <td className="px-4 py-3 text-slate-800 font-medium">
                      {item.notification_type}
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      {item.reference || '—'}
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      {item.message_id ?? 'Unlinked'}
                    </td>
                    <td className="px-4 py-3">
                      <select
                        value={item.status}
                        onChange={(e) =>
                          handleStatusUpdate(
                            item.notification_event_id,
                            e.target.value
                          )
                        }
                        className={`rounded-full border px-2.5 py-1 text-xs font-medium focus:outline-none ${
                          STATUS_STYLES[item.status] || 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        {STATUS_OPTIONS.map((status) => (
                          <option key={status} value={status}>
                            {status}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="px-4 py-3 text-slate-600 whitespace-nowrap">
                      {formatDate(item.triggered_at)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
