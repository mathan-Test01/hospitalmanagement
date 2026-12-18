import { useEffect, useState } from 'react';
import { Search, ReceiptIndianRupee } from 'lucide-react';
import api from '../api/client';
import { SkeletonTable } from '../components/SkeletonLoader';

export default function PharmacyRecentBillsPage({ onActiveCountChange }) {
  const [invoices, setInvoices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('All'); // All | Pending | Paid | Completed
  const [search, setSearch] = useState('');
  const [error, setError] = useState('');

  const loadInvoices = async () => {
    try {
      const { data } = await api.get('/billing/invoices?category=Medicine');
      const medOnly = (Array.isArray(data?.items) ? data.items : []).filter(
        (b) => b.category === 'Medicine'
      );
      setInvoices(medOnly);
      const activeCount = medOnly.filter((b) => b.fulfillmentStatus !== 'Completed').length;
      if (onActiveCountChange) onActiveCountChange(activeCount);
    } catch {
      setInvoices([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadInvoices();
    const timer = setInterval(loadInvoices, 12000);
    return () => clearInterval(timer);
  }, []);

  const handleHandOver = async (invoiceId) => {
    setError('');
    try {
      await api.put(`/billing/invoices/${invoiceId}/complete`);
      await loadInvoices();
    } catch (err) {
      setError(err.response?.data?.message || 'Payment must be collected at Reception Cash Counter first.');
    }
  };

  const filtered = invoices.filter((inv) => {
    if (statusFilter === 'Pending' && inv.paymentStatus !== 'Pending') return false;
    if (statusFilter === 'Paid' && !(inv.paymentStatus === 'Paid' && inv.fulfillmentStatus !== 'Completed'))
      return false;
    if (statusFilter === 'Completed' && inv.fulfillmentStatus !== 'Completed') return false;

    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      (inv.billNo || '').toLowerCase().includes(q) ||
      (inv.patientName || '').toLowerCase().includes(q) ||
      (inv.patientCode || '').toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#0F172A] tracking-tight">Recent Medicine Bills</h1>
          <p className="text-sm text-[#64748B]">
            Verify Cash Counter payment status and hand over paid medicine orders
          </p>
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by Bill #, Patient Name, or ST1001..."
            className="w-full pl-8 pr-3 py-2 text-xs rounded-xl border border-slate-200/80 bg-white"
          />
        </div>
      </div>

      {/* Filter Chips */}
      <div className="flex flex-wrap items-center gap-1.5">
        {[
          { key: 'All', label: 'All' },
          { key: 'Pending', label: 'Awaiting Cash Counter' },
          { key: 'Paid', label: 'Paid • Ready to Hand Over' },
          { key: 'Completed', label: 'Dispensed' },
        ].map((f) => (
          <button
            key={f.key}
            type="button"
            onClick={() => setStatusFilter(f.key)}
            className={`px-3 py-1.5 rounded-full text-xs font-bold border cursor-pointer transition ${
              statusFilter === f.key
                ? 'bg-[var(--hms-primary)] text-white border-[var(--hms-primary)]'
                : 'bg-white text-[#64748B] border-slate-200 hover:border-[var(--hms-primary-border)]'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
          {error}
        </div>
      )}

      {/* Bills Table */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-[0_4px_20px_rgba(15,23,42,0.04)] overflow-hidden">
        {loading ? (
          <div className="p-5">
            <SkeletonTable rows={5} />
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-10 text-center text-sm text-[#64748B] flex flex-col items-center gap-2">
            <ReceiptIndianRupee className="w-8 h-8 text-slate-300" />
            <span>No matching Medicine bills found.</span>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[var(--hms-primary-soft)]/80 border-b border-slate-200/80 text-[11px] uppercase text-[var(--hms-primary-text)]">
                <tr>
                  <th className="py-3 px-4 font-bold">Bill #</th>
                  <th className="py-3 px-4 font-bold">Patient</th>
                  <th className="py-3 px-4 font-bold">Medicines</th>
                  <th className="py-3 px-4 font-bold text-right">Amount</th>
                  <th className="py-3 px-4 font-bold text-right">Status / Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((inv) => {
                  const isPaid = inv.paymentStatus === 'Paid';
                  const isDone = inv.fulfillmentStatus === 'Completed';
                  return (
                    <tr key={inv.id} className="hover:bg-[var(--hms-primary-soft)]/40">
                      <td className="py-3 px-4 font-mono font-bold text-[var(--hms-primary-text)]">{inv.billNo}</td>
                      <td className="py-3 px-4">
                        <div className="font-bold text-[#0F172A]">{inv.patientName}</div>
                        {inv.patientCode && (
                          <div className="text-[10px] font-mono text-[#64748B]">{inv.patientCode}</div>
                        )}
                      </td>
                      <td className="py-3 px-4 text-[#64748B] max-w-xs truncate">{inv.itemsSummary || '—'}</td>
                      <td className="py-3 px-4 text-right font-extrabold text-sm text-[#0F172A] tabular-nums">
                        ₹{Number(inv.amount).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </td>
                      <td className="py-3 px-4 text-right">
                        {isDone ? (
                          <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-slate-100 text-slate-600 font-bold text-[11px]">
                            Dispensed
                          </span>
                        ) : isPaid ? (
                          <button
                            type="button"
                            onClick={() => handleHandOver(inv.id)}
                            className="px-3 py-1.5 rounded-xl bg-[#10B981] hover:bg-emerald-600 text-white font-bold text-xs cursor-pointer transition"
                          >
                            PAID • Hand Over
                          </button>
                        ) : (
                          <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-amber-50 text-amber-700 border border-amber-200 font-bold text-[11px]">
                            Awaiting Cash Counter
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
