import { useEffect, useState } from 'react';
import { Truck, Search, Plus, CheckCircle2 } from 'lucide-react';
import api from '../api/client';
import { EmptyState } from '../components/EmptyState';
import { Toast } from '../components/Toast';

export default function AmbulancePage() {
  const [trips, setTrips] = useState([]);
  const [patientCode, setPatientCode] = useState('');
  const [patientName, setPatientName] = useState('');
  const [patientPhone, setPatientPhone] = useState('');
  const [routeDetails, setRouteDetails] = useState('');
  const [amountPaid, setAmountPaid] = useState('');
  const [paymentMode, setPaymentMode] = useState('Cash');
  const [tripDate, setTripDate] = useState(new Date().toISOString().slice(0, 16));
  const [toast, setToast] = useState('');

  const loadTrips = async () => {
    const { data } = await api.get('/ambulance-trips');
    setTrips(Array.isArray(data) ? data : []);
  };

  useEffect(() => {
    loadTrips();
  }, []);

  const handleFetchPatient = async () => {
    if (!patientCode.trim()) return;
    try {
      const { data } = await api.get(`/patients/by-code/${encodeURIComponent(patientCode.trim())}`);
      setPatientCode(data.patientCode);
      setPatientName(data.fullName || '');
      setPatientPhone(data.phone || '');
    } catch {
      alert('Patient ID not found — enter walk-in patient details.');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    await api.post('/ambulance-trips', {
      tripDate,
      patientCode: patientCode.trim() || null,
      patientName,
      patientPhone,
      routeDetails,
      amountPaid: Number(amountPaid),
      paymentMode,
    });
    setPatientCode('');
    setPatientName('');
    setPatientPhone('');
    setRouteDetails('');
    setAmountPaid('');
    setToast('Ambulance trip recorded & synced to Hospital Income Ledger.');
    setTimeout(() => setToast(''), 3500);
    loadTrips();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#1E293B]">Ambulance Usage &amp; Patient Payment</h1>
        <p className="text-sm text-slate-500">
          Log ambulance trips &amp; patient payments — automatically recorded as Hospital Income
        </p>
      </div>

      <Toast message={toast} onClose={() => setToast('')} />

      <form onSubmit={handleSubmit} className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-xs space-y-4">
        <div className="text-sm font-bold text-[var(--hms-primary)] flex items-center gap-2">
          <Truck className="w-4 h-4" /> Record Ambulance Trip
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          <input
            type="datetime-local"
            required
            value={tripDate}
            onChange={(e) => setTripDate(e.target.value)}
            className="px-3 py-2 rounded-xl border border-slate-200 text-sm"
          />
          <div className="flex gap-1.5">
            <input
              type="text"
              placeholder="Patient ID (ST1001 optional)"
              value={patientCode}
              onChange={(e) => setPatientCode(e.target.value)}
              className="flex-1 px-3 py-2 rounded-xl border border-slate-200 text-sm uppercase"
            />
            <button
              type="button"
              onClick={handleFetchPatient}
              className="px-3 py-2 rounded-xl bg-[var(--hms-primary)] text-white text-xs font-bold cursor-pointer"
            >
              <Search className="w-3.5 h-3.5" />
            </button>
          </div>
          <input
            required
            placeholder="Patient Name *"
            value={patientName}
            onChange={(e) => setPatientName(e.target.value)}
            className="px-3 py-2 rounded-xl border border-slate-200 text-sm"
          />
          <input
            placeholder="Phone"
            value={patientPhone}
            onChange={(e) => setPatientPhone(e.target.value)}
            className="px-3 py-2 rounded-xl border border-slate-200 text-sm"
          />
          <input
            required
            placeholder="Route / Trip Details (From - To / Km)"
            value={routeDetails}
            onChange={(e) => setRouteDetails(e.target.value)}
            className="px-3 py-2 rounded-xl border border-slate-200 text-sm"
          />
          <div className="flex gap-2">
            <input
              type="number"
              required
              placeholder="Amount Paid (₹)"
              value={amountPaid}
              onChange={(e) => setAmountPaid(e.target.value)}
              className="flex-1 px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
            <select
              value={paymentMode}
              onChange={(e) => setPaymentMode(e.target.value)}
              className="px-2.5 py-2 rounded-xl border border-slate-200 text-sm"
            >
              <option value="Cash">Cash</option>
              <option value="UPI">UPI</option>
            </select>
          </div>
        </div>
        <div className="flex justify-end">
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl btn-gold text-sm cursor-pointer"
          >
            <Plus className="w-4 h-4" /> Save Trip &amp; Record Income
          </button>
        </div>
      </form>

      <div className="card-elevated overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="bg-[var(--hms-primary-soft)] text-[var(--hms-primary-text)] text-xs uppercase font-bold tracking-wider border-b border-[#E2E8F0]">
            <tr>
              <th className="px-4 py-3.5">Date &amp; Time</th>
              <th className="px-4 py-3.5">Patient</th>
              <th className="px-4 py-3.5">Route / Trip Details</th>
              <th className="px-4 py-3.5">Payment Mode</th>
              <th className="px-4 py-3.5 text-right">Amount Paid</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {trips.length === 0 ? (
              <tr>
                <td colSpan={5}>
                  <EmptyState
                    icon={Truck}
                    title="No ambulance trips recorded"
                    subtitle="Use the form above to log an ambulance trip and record patient payment."
                  />
                </td>
              </tr>
            ) : (
              trips.map((t) => (
                <tr key={t.id} className="hover:bg-slate-50/70 transition-colors">
                  <td className="px-4 py-3.5 text-xs text-slate-600 tabular-nums">
                    {new Date(t.tripDate).toLocaleString()}
                  </td>
                  <td className="px-4 py-3 font-semibold text-[#1E293B]">
                    {t.patientName} {t.patientCode ? `(${t.patientCode})` : ''}
                    <div className="text-xs text-slate-500 font-normal">{t.patientPhone}</div>
                  </td>
                  <td className="px-4 py-3 text-slate-700">{t.routeDetails}</td>
                  <td className="px-4 py-3 text-xs font-semibold">{t.paymentMode}</td>
                  <td className="px-4 py-3 text-right font-bold text-emerald-700">
                    +₹{Number(t.amountPaid).toFixed(2)}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
