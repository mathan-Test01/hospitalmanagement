import { useEffect, useState } from 'react';
import { Printer, ReceiptIndianRupee, CheckCircle2, Clock, X, ArrowRight } from 'lucide-react';
import api from '../api/client';
import { Drawer, Modal } from '../components/Modal';
import { SkeletonTable } from '../components/SkeletonLoader';
import { RECEIPT_HEADER, RECEIPT_SUBHEADER, RECEIPT_FOOTER } from '../config/appConfig';

export default function BillingQueuePage({ onPendingCountChange }) {
  const [statusFilter, setStatusFilter] = useState('Pending'); // Pending | Paid | Completed
  const [categoryFilter, setCategoryFilter] = useState('All'); // All | Medicine | Lab | Discharge
  const [items, setItems] = useState([]);
  const [pendingCount, setPendingCount] = useState(0);
  const [loading, setLoading] = useState(true);

  const [payDrawer, setPayDrawer] = useState(null);
  const [paymentMode, setPaymentMode] = useState('Cash');
  const [paying, setPaying] = useState(false);
  const [error, setError] = useState('');
  const [paidReceipt, setPaidReceipt] = useState(null);

  const loadInvoices = async (st = statusFilter, cat = categoryFilter) => {
    try {
      const { data } = await api.get(
        `/billing/invoices?status=${encodeURIComponent(st)}&category=${encodeURIComponent(cat)}`
      );
      setItems(Array.isArray(data?.items) ? data.items : []);
      const count = Number(data?.pendingCount ?? 0);
      setPendingCount(count);
      if (onPendingCountChange) onPendingCountChange(count);
    } catch {
      setItems([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadInvoices(statusFilter, categoryFilter);
    const timer = setInterval(() => loadInvoices(statusFilter, categoryFilter), 12000);
    return () => clearInterval(timer);
  }, [statusFilter, categoryFilter]);

  const handleConfirmPayment = async () => {
    if (!payDrawer) return;
    setError('');
    setPaying(true);
    try {
      const { data } = await api.put(`/billing/invoices/${payDrawer.id}/pay`, { paymentMode });
      setPayDrawer(null);
      setPaidReceipt(data);
      await loadInvoices(statusFilter, categoryFilter);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to record payment.');
    } finally {
      setPaying(false);
    }
  };

  const categoryBadge = (cat) => {
    if (cat === 'Lab') return 'bg-orange-50 text-[#F97316] border-orange-200';
    if (cat === 'Discharge') return 'bg-rose-50 text-[#F43F5E] border-rose-200';
    return 'bg-[var(--hms-primary-soft)] text-[var(--hms-primary)] border-[var(--hms-primary-border)]';
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#0F172A] tracking-tight">Centralized Billing Queue</h1>
          <p className="text-sm text-[#64748B]">
            Collect payments for Pharmacy, Lab Tests, and IP Discharge bills in one place
          </p>
        </div>

        {/* Status Filter Segmented Bar */}
        <div className="inline-flex gap-1 rounded-xl bg-slate-100 border border-slate-200 p-1">
          {[
            { key: 'Pending', label: `Pending (${pendingCount})` },
            { key: 'Paid', label: 'Paid / Ready' },
            { key: 'Completed', label: 'Completed' },
          ].map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setStatusFilter(tab.key)}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition ${
                statusFilter === tab.key
                  ? 'bg-[var(--hms-primary)] text-white shadow-xs'
                  : 'text-[#64748B] hover:text-[#0F172A]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Category Chips */}
      <div className="flex flex-wrap items-center gap-2">
        {['All', 'Medicine', 'Lab', 'Discharge'].map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setCategoryFilter(cat)}
            className={`px-3 py-1.5 rounded-full text-xs font-bold border cursor-pointer transition ${
              categoryFilter === cat
                ? 'bg-[var(--hms-primary-soft)] text-[var(--hms-primary)] border-[var(--hms-primary-border)]'
                : 'bg-white text-[#64748B] border-slate-200 hover:border-slate-300'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Invoices Table */}
      <div className="bg-white rounded-2xl border border-slate-100 shadow-[0_4px_20px_rgba(15,23,42,0.04)] overflow-hidden">
        {loading ? (
          <div className="p-5">
            <SkeletonTable rows={5} />
          </div>
        ) : items.length === 0 ? (
          <div className="p-10 text-center text-sm text-[#64748B]">
            No {statusFilter.toLowerCase()} bills found{categoryFilter !== 'All' ? ` in ${categoryFilter}` : ''}.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50/80 border-b border-slate-100 text-[11px] uppercase text-[#64748B]">
                <tr>
                  <th className="py-3 px-4 font-bold">Bill #</th>
                  <th className="py-3 px-4 font-bold">Patient</th>
                  <th className="py-3 px-4 font-bold">Category</th>
                  <th className="py-3 px-4 font-bold">Items Summary</th>
                  <th className="py-3 px-4 font-bold text-right">Amount</th>
                  <th className="py-3 px-4 font-bold text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((b) => (
                  <tr key={b.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 font-mono font-bold text-[var(--hms-primary)]">{b.billNo}</td>
                    <td className="py-3 px-4">
                      <div className="font-bold text-[#0F172A]">{b.patientName}</div>
                      {b.patientCode && (
                        <div className="text-[10px] font-mono text-[#64748B]">{b.patientCode}</div>
                      )}
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${categoryBadge(
                          b.category
                        )}`}
                      >
                        {b.category}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-[#64748B] max-w-xs truncate">{b.itemsSummary || '—'}</td>
                    <td className="py-3 px-4 text-right font-extrabold text-sm text-[#0F172A] tabular-nums">
                      ₹{Number(b.amount).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </td>
                    <td className="py-3 px-4 text-right">
                      {b.paymentStatus === 'Pending' ? (
                        <button
                          type="button"
                          onClick={() => {
                            setError('');
                            setPaymentMode('Cash');
                            setPayDrawer(b);
                          }}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[var(--hms-primary)] hover:bg-[var(--hms-primary-hover)] text-white text-xs font-bold cursor-pointer transition"
                        >
                          Collect Payment <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setPaidReceipt(b)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-50 text-[#10B981] border border-emerald-200 hover:bg-emerald-100 text-xs font-bold cursor-pointer transition"
                        >
                          <Printer className="w-3.5 h-3.5" /> Paid ({b.paymentMode})
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Collect Payment Right-Side Slide-Over Drawer */}
      {payDrawer && (
        <Drawer maxWidth="max-w-md">
          <div className="flex flex-col justify-between h-full gap-4">
            <div className="space-y-4">
              <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                <div>
                  <h2 className="text-base font-bold text-[#0F172A]">Collect Payment</h2>
                  <p className="text-xs font-mono text-[var(--hms-primary)] font-bold">{payDrawer.billNo}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setPayDrawer(null)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {error && (
                <div className="p-2.5 rounded-xl bg-rose-50 text-rose-700 text-xs border border-rose-200">
                  {error}
                </div>
              )}

              <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-2 text-xs">
                <div className="flex justify-between">
                  <span className="text-[#64748B]">Patient:</span>
                  <strong className="text-[#0F172A]">
                    {payDrawer.patientName} {payDrawer.patientCode ? `(${payDrawer.patientCode})` : ''}
                  </strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#64748B]">Category:</span>
                  <strong className="text-[#0F172A]">{payDrawer.category}</strong>
                </div>
                <div className="pt-1 border-t border-slate-200">
                  <span className="text-[#64748B] block mb-0.5">Items / Details:</span>
                  <span className="font-semibold text-[#0F172A]">{payDrawer.itemsSummary || '—'}</span>
                </div>
              </div>

              <div className="rounded-xl bg-[var(--hms-primary-soft)] border border-[var(--hms-primary-border)] p-4 flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-[var(--hms-primary)]">
                  Amount Payable
                </span>
                <span className="text-2xl font-extrabold text-[#0F172A] tabular-nums">
                  ₹{Number(payDrawer.amount).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </span>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#64748B] mb-2">
                  Select Payment Mode
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {['Cash', 'UPI', 'Card'].map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => setPaymentMode(mode)}
                      className={`py-2.5 rounded-xl text-xs font-bold border cursor-pointer transition ${
                        paymentMode === mode
                          ? 'bg-[var(--hms-primary)] text-white border-[var(--hms-primary)]'
                          : 'bg-white text-[#0F172A] border-slate-200 hover:border-[var(--hms-primary-border)]'
                      }`}
                    >
                      {mode}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="pt-3 border-t border-slate-200 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPayDrawer(null)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-[#64748B] hover:bg-slate-100 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={paying}
                onClick={handleConfirmPayment}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-[var(--hms-primary)] hover:bg-[var(--hms-primary-hover)] text-white text-xs font-bold cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4" />
                {paying ? 'Recording...' : 'Confirm Payment Received'}
              </button>
            </div>
          </div>
        </Drawer>
      )}

      {/* Paid 80mm Thermal Receipt Modal */}
      {paidReceipt && (
        <Modal maxWidth="max-w-sm">
          <div className="space-y-4">
            <div
              id="thermal-receipt"
              className="mx-auto w-[302px] bg-white text-black font-mono text-[11px] leading-snug p-3 border border-dashed border-slate-300"
            >
              <div className="text-center font-bold border-b border-black pb-2">
                <div className="text-[13px] tracking-wide">{RECEIPT_HEADER}</div>
                <div className="text-[10px] font-normal mt-0.5">{RECEIPT_SUBHEADER}</div>
              </div>

              <div className="text-center font-bold text-[12px] py-1 border-b border-black tracking-wider">
                PAID RECEIPT • {paidReceipt.category?.toUpperCase()}
              </div>

              <div className="py-1.5 border-b border-dashed border-black space-y-0.5 text-[10.5px]">
                <div>Bill No : <span className="font-bold">{paidReceipt.billNo}</span></div>
                <div>
                  Patient : <span className="font-bold">{paidReceipt.patientName}</span>{' '}
                  {paidReceipt.patientCode ? `(${paidReceipt.patientCode})` : ''}
                </div>
                <div>Payment : <span className="font-bold">{paidReceipt.paymentMode} • PAID</span></div>
                <div>Date : {new Date(paidReceipt.paidAt || paidReceipt.createdAt).toLocaleString()}</div>
              </div>

              <div className="py-1.5 border-b border-dashed border-black text-[10.5px]">
                <div className="font-bold">Details:</div>
                <div>{paidReceipt.itemsSummary || 'Hospital Services'}</div>
              </div>

              <div className="py-1.5 border-b border-black flex justify-between font-bold text-[12px]">
                <span>TOTAL PAID :</span>
                <span>Rs. {Number(paidReceipt.amount).toFixed(2)}</span>
              </div>

              <div className="text-center font-bold text-[10px] pt-3 border-t border-dashed border-black">
                {RECEIPT_FOOTER}
              </div>
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPaidReceipt(null)}
                className="px-4 py-2 rounded-xl text-sm font-medium text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl btn-gold text-sm font-bold cursor-pointer"
              >
                <Printer className="w-4 h-4" /> Print Receipt
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
