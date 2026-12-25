import { useEffect, useState } from 'react';

const API_BASE = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api';
const QR_BASE = `${API_BASE}/qr-services`;

const STATE_STYLES = {
  SUCCESS: 'bg-emerald-50 border-emerald-200 text-emerald-800',
  ALREADY_USED: 'bg-amber-50 border-amber-200 text-amber-800',
  INVALID: 'bg-rose-50 border-rose-200 text-rose-800',
  REVOKED: 'bg-rose-50 border-rose-200 text-rose-800',
  EXPIRED: 'bg-rose-50 border-rose-200 text-rose-800',
  UNAUTHORIZED: 'bg-orange-50 border-orange-200 text-orange-800',
  SERVER_ERROR: 'bg-slate-100 border-slate-300 text-slate-800',
};

export default function QrServiceDistribution() {
  const [eventServices, setEventServices] = useState([]);
  const [usageLogs, setUsageLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [scanResult, setScanResult] = useState(null);
  const [qrResult, setQrResult] = useState(null);

  const [qrForm, setQrForm] = useState({ registration_id: '', expires_at: '' });
  const [scanForm, setScanForm] = useState({ token: '', event_service_id: '', notes: '' });

  useEffect(() => {
    let ignore = false;

    const loadInitialData = async () => {
      try {
        const [servicesRes, logsRes] = await Promise.all([
          fetch(`${QR_BASE}/event-services`),
          fetch(`${QR_BASE}/service-usage`),
        ]);
        const servicesJson = await servicesRes.json();
        const logsJson = await logsRes.json();

        if (!ignore) {
          if (servicesJson.success) setEventServices(servicesJson.data || []);
          if (logsJson.success) setUsageLogs(logsJson.data || []);
        }
      } catch {
        if (!ignore) {
          setScanResult({
            state: 'SERVER_ERROR',
            message: 'Could not connect to QR & Services API.',
          });
        }
      } finally {
        if (!ignore) setLoading(false);
      }
    };

    loadInitialData();
    return () => {
      ignore = true;
    };
  }, []);

  const handleGenerateQr = async (e) => {
    e.preventDefault();
    setQrResult(null);
    try {
      const res = await fetch(`${QR_BASE}/qr-codes`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          registration_id: Number(qrForm.registration_id),
          expires_at: qrForm.expires_at || null,
        }),
      });
      const json = await res.json();
      setQrResult(
        json.success
          ? { ok: true, data: json.data }
          : { ok: false, message: json.message || 'Failed to generate QR.' }
      );
    } catch (err) {
      setQrResult({ ok: false, message: err.message });
    }
  };

  const handleScanService = async (e) => {
    e.preventDefault();
    setScanResult(null);
    try {
      const res = await fetch(`${QR_BASE}/service-usage/scan`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          token: scanForm.token.trim(),
          event_service_id: Number(scanForm.event_service_id),
          notes: scanForm.notes.trim() || null,
        }),
      });
      const json = await res.json();
      setScanResult({
        state: json.state || (json.success ? 'SUCCESS' : 'INVALID'),
        message: json.message,
      });

      if (json.success) {
        const logsRes = await fetch(`${QR_BASE}/service-usage`);
        const logsJson = await logsRes.json();
        if (logsJson.success) setUsageLogs(logsJson.data || []);
        setScanForm({ ...scanForm, token: '', notes: '' });
      }
    } catch (err) {
      setScanResult({ state: 'SERVER_ERROR', message: err.message });
    }
  };

  return (
    <div className="max-w-6xl mx-auto p-6 space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">
          QR Identity & Event Service Distribution
        </h1>
        <p className="text-sm text-slate-600 mt-1">
          Generate registration QR codes and scan/validate participant services.
        </p>
      </div>

      {/* Generate QR */}
      <form
        onSubmit={handleGenerateQr}
        className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-4"
      >
        <h2 className="text-base font-semibold text-slate-800">Generate Registration QR</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Registration ID *
            </label>
            <input
              type="number"
              required
              value={qrForm.registration_id}
              onChange={(e) => setQrForm({ ...qrForm, registration_id: e.target.value })}
              placeholder="e.g. 101"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Expires At (optional)
            </label>
            <input
              type="datetime-local"
              value={qrForm.expires_at}
              onChange={(e) => setQrForm({ ...qrForm, expires_at: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <button
            type="submit"
            className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
          >
            Generate / Retrieve QR
          </button>
        </div>

        {qrResult && (
          <div
            className={`rounded-lg border px-4 py-3 text-sm ${
              qrResult.ok
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-rose-50 border-rose-200 text-rose-800'
            }`}
          >
            {qrResult.ok
              ? `Active QR Token: ${qrResult.data.token} (Status: ${qrResult.data.status})`
              : qrResult.message}
          </div>
        )}
      </form>

      {/* Scanner / Service Validation */}
      <form
        onSubmit={handleScanService}
        className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-4"
      >
        <h2 className="text-base font-semibold text-slate-800">
          Scan QR & Validate Service
        </h2>

        {scanResult && (
          <div
            className={`rounded-lg border px-4 py-3 text-sm font-medium ${
              STATE_STYLES[scanResult.state] || STATE_STYLES.SERVER_ERROR
            }`}
          >
            [{scanResult.state}] {scanResult.message}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              QR Token *
            </label>
            <input
              type="text"
              required
              value={scanForm.token}
              onChange={(e) => setScanForm({ ...scanForm, token: e.target.value })}
              placeholder="Paste or scan QR token"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Event Service *
            </label>
            <select
              required
              value={scanForm.event_service_id}
              onChange={(e) =>
                setScanForm({ ...scanForm, event_service_id: e.target.value })
              }
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
            >
              <option value="">Select service</option>
              {eventServices.map((svc) => (
                <option key={svc.event_service_id} value={svc.event_service_id}>
                  {svc.name} ({svc.multi_use ? 'Multi-use' : 'Single-use'})
                </option>
              ))}
            </select>
          </div>
          <button
            type="submit"
            className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700"
          >
            Validate & Grant
          </button>
        </div>
      </form>

      {/* Usage History */}
      <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-50 text-left text-xs font-semibold uppercase text-slate-600">
              <tr>
                <th className="px-4 py-3">Usage ID</th>
                <th className="px-4 py-3">Service</th>
                <th className="px-4 py-3">Registration</th>
                <th className="px-4 py-3">Seq</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Used At</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                    Loading usage logs...
                  </td>
                </tr>
              ) : usageLogs.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                    No service usage records found.
                  </td>
                </tr>
              ) : (
                usageLogs.map((log) => (
                  <tr key={log.service_usage_id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-medium">#{log.service_usage_id}</td>
                    <td className="px-4 py-3">{log.service_name}</td>
                    <td className="px-4 py-3">{log.registration_id}</td>
                    <td className="px-4 py-3">{log.usage_sequence}</td>
                    <td className="px-4 py-3">{log.status}</td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      {new Date(log.used_at).toLocaleString()}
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
