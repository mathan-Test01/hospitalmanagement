import { useEffect, useState } from 'react';
import {
  Printer,
  CheckCircle2,
  X,
  ArrowRight,
  FlaskConical,
  ReceiptIndianRupee,
  Search,
} from 'lucide-react';
import api from '../api/client';
import { Drawer, Modal } from '../components/Modal';
import { SkeletonTable } from '../components/SkeletonLoader';
import { Toast } from '../components/Toast';
import { RECEIPT_HEADER, RECEIPT_SUBHEADER, RECEIPT_FOOTER } from '../config/appConfig';

export default function CashCounterPage() {
  const [activeTab, setActiveTab] = useState('counter'); // counter | lab
  const [statusFilter, setStatusFilter] = useState('Pending'); // Pending | Paid | All
  const [categoryFilter, setCategoryFilter] = useState('All'); // All | Medicine | Lab | Discharge
  const [items, setItems] = useState([]);
  const [pendingCount, setPendingCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  // Collect Payment Drawer
  const [payDrawer, setPayDrawer] = useState(null);
  const [paymentMode, setPaymentMode] = useState('Cash');
  const [paying, setPaying] = useState(false);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');
  const [paidReceipt, setPaidReceipt] = useState(null);

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3500);
  };

  // Lab Test Billing Form
  const [patientCodeInput, setPatientCodeInput] = useState('');
  const [patientName, setPatientName] = useState('');
  const [patientPhone, setPatientPhone] = useState('');
  const [patientLookupMsg, setPatientLookupMsg] = useState('');
  const [labTestNames, setLabTestNames] = useState('');
  const [labAmount, setLabAmount] = useState('');
  const [labPaymentMode, setLabPaymentMode] = useState('Cash');
  const [submittingLab, setSubmittingLab] = useState(false);

  const loadInvoices = async (st = statusFilter, cat = categoryFilter) => {
    try {
      const qs = st === 'All' ? '' : `status=${encodeURIComponent(st)}`;
      const catQs = `category=${encodeURIComponent(cat)}`;
      const { data } = await api.get(`/billing/invoices?${[qs, catQs].filter(Boolean).join('&')}`);
      setItems(Array.isArray(data?.items) ? data.items : []);
      setPendingCount(Number(data?.pendingCount ?? 0));
    } catch {
      setItems([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadInvoices(statusFilter, categoryFilter);
  }, [statusFilter, categoryFilter]);

  const handleFetchPatient = async () => {
    const code = patientCodeInput.trim();
    if (!code) {
      setPatientLookupMsg('');
      return;
    }
    try {
      const { data } = await api.get(`/patients/by-code/${encodeURIComponent(code)}`);
      setPatientCodeInput(data.patientCode);
      setPatientName(data.fullName || '');
      setPatientPhone(data.phone || '');
      setPatientLookupMsg(`Matched: ${data.patientCode}`);
    } catch {
      setPatientLookupMsg('Patient ID not found — enter walk-in details');
    }
  };

  const handleConfirmPayment = async () => {
    if (!payDrawer) return;
    setError('');
    setPaying(true);
    try {
      const isMedicineBill = payDrawer.category === 'Medicine';
      const billNo = payDrawer.billNo;
      const { data } = await api.put(`/billing/invoices/${payDrawer.id}/pay`, { paymentMode });
      setPayDrawer(null);
      if (isMedicineBill) {
        showToast(`Payment recorded — ${billNo} marked as Paid (${paymentMode})`);
      } else {
        setPaidReceipt(data);
      }
      await loadInvoices(statusFilter, categoryFilter);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to record payment.');
    } finally {
      setPaying(false);
    }
  };

  const handleCreateAndPayLab = async (e) => {
    e.preventDefault();
    setError('');
    if (!patientName.trim() || !labTestNames.trim() || Number(labAmount) <= 0) {
      setError('Please enter Patient Name, Lab Test(s), and a valid Fee.');
      return;
    }
    setSubmittingLab(true);
    try {
      const { data: created } = await api.post('/billing/invoices', {
        patientCode: patientCodeInput.trim() || null,
        patientName: patientName.trim(),
        category: 'Lab',
        itemsSummary: labTestNames.trim(),
        amount: Number(labAmount),
      });
      const { data: paid } = await api.put(`/billing/invoices/${created.id}/pay`, {
        paymentMode: labPaymentMode,
      });
      await api.put(`/billing/invoices/${created.id}/complete`).catch(() => {});
      setPatientCodeInput('');
      setPatientName('');
      setPatientPhone('');
      setPatientLookupMsg('');
      setLabTestNames('');
      setLabAmount('');
      setPaidReceipt(paid);
      await loadInvoices(statusFilter, categoryFilter);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to process Lab bill.');
    } finally {
      setSubmittingLab(false);
    }
  };

  const filteredItems = items.filter((b) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      (b.billNo || '').toLowerCase().includes(q) ||
      (b.patientName || '').toLowerCase().includes(q) ||
      (b.patientCode || '').toLowerCase().includes(q)
    );
  });

  const categoryBadge = (cat) => {
    if (cat === 'Lab') return 'bg-amber-50 text-amber-700 border-amber-200';
    if (cat === 'Discharge') return 'bg-rose-50 text-rose-700 border-rose-200';
    return 'bg-[var(--hms-primary-soft)] text-[var(--hms-primary-text)] border-[var(--hms-primary-border)]';
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#0F172A] tracking-tight">
            Cash Counter &amp; Lab Billing
          </h1>
          <p className="text-sm text-[#64748B]">
            Collect payments for Medicine, Lab Test &amp; Discharge bills and issue Lab Test receipts
          </p>
        </div>

        <div className="inline-flex gap-1 rounded-xl bg-slate-50/90 border border-slate-200/80 p-1">
          <button
            type="button"
            onClick={() => setActiveTab('counter')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold cursor-pointer transition ${
              activeTab === 'counter'
                ? 'bg-[var(--hms-primary)] text-white shadow-xs'
                : 'text-[#64748B] hover:text-[var(--hms-primary-text)]'
            }`}
          >
            <ReceiptIndianRupee className="w-3.5 h-3.5" />
            Cash Counter
            {pendingCount > 0 && (
              <span
                className={`px-1.5 py-0.5 rounded-full text-[10px] font-extrabold tabular-nums ${
                  activeTab === 'counter' ? 'bg-white/25 text-white' : 'bg-[var(--hms-primary-tint)] text-[var(--hms-primary-text)]'
                }`}
              >
                {pendingCount}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('lab')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold cursor-pointer transition ${
              activeTab === 'lab'
                ? 'bg-[var(--hms-primary)] text-white shadow-xs'
                : 'text-[#64748B] hover:text-[var(--hms-primary-text)]'
            }`}
          >
            <FlaskConical className="w-3.5 h-3.5" />
            Lab Test Billing
          </button>
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-rose-50 text-rose-700 text-xs font-semibold border border-rose-200">
          {error}
        </div>
      )}
      <Toast message={toast} onClose={() => setToast('')} />

      {activeTab === 'lab' ? (
        <form
          onSubmit={handleCreateAndPayLab}
          className="bg-white rounded-2xl p-6 border border-slate-200/80 shadow-[0_4px_20px_rgba(15,23,42,0.04)] space-y-4 max-w-2xl"
        >
          <h2 className="text-sm font-bold text-[var(--hms-primary-text)] uppercase tracking-wide flex items-center gap-2">
            <FlaskConical className="w-4 h-4" /> Create Lab Test Bill &amp; Collect Payment
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 bg-[var(--hms-primary-soft)]/60 p-3.5 rounded-xl border border-slate-200/80">
            <div className="flex gap-1.5">
              <input
                type="text"
                placeholder="Patient ID (ST1001)"
                value={patientCodeInput}
                onChange={(e) => setPatientCodeInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleFetchPatient();
                  }
                }}
                className="w-full px-2.5 py-2 rounded-xl border border-[var(--hms-primary-border)] bg-white text-xs uppercase"
              />
              <button
                type="button"
                onClick={handleFetchPatient}
                className="px-2.5 py-2 rounded-xl bg-[var(--hms-primary)] hover:bg-[var(--hms-primary-hover)] text-white text-xs font-bold cursor-pointer shrink-0"
              >
                Fetch
              </button>
            </div>
            <input
              required
              placeholder="Patient / Walk-in Name *"
              value={patientName}
              onChange={(e) => setPatientName(e.target.value)}
              className="px-3 py-2 rounded-xl border border-[var(--hms-primary-border)] bg-white text-xs"
            />
            <input
              placeholder="Phone"
              value={patientPhone}
              onChange={(e) => setPatientPhone(e.target.value)}
              className="px-3 py-2 rounded-xl border border-[var(--hms-primary-border)] bg-white text-xs"
            />
            {patientLookupMsg && (
              <div className="sm:col-span-3 text-[11px] font-semibold text-[var(--hms-primary-text)]">
                {patientLookupMsg}
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-[#64748B] mb-1">Lab Test Name(s) *</label>
              <input
                required
                placeholder="e.g. CBC, Lipid Profile, Blood Sugar"
                value={labTestNames}
                onChange={(e) => setLabTestNames(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-[var(--hms-primary-border)] text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#64748B] mb-1">Lab Fee (₹) *</label>
              <input
                type="text"
                inputMode="numeric"
                required
                placeholder="e.g. 1200"
                value={labAmount}
                onChange={(e) => setLabAmount(e.target.value.replace(/[^\d.]/g, ''))}
                className="w-full px-3 py-2 rounded-xl border border-[var(--hms-primary-border)] text-xs font-bold tabular-nums"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-200/80">
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-[#64748B]">Payment Mode:</span>
              {['Cash', 'UPI', 'Card'].map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setLabPaymentMode(m)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold border cursor-pointer transition ${
                    labPaymentMode === m
                      ? 'bg-[var(--hms-primary)] text-white border-[var(--hms-primary)]'
                      : 'bg-white text-[#0F172A] border-slate-200'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
            <button
              type="submit"
              disabled={submittingLab}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[var(--hms-primary)] hover:bg-[var(--hms-primary-hover)] text-white text-xs font-bold cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              {submittingLab ? 'Processing...' : 'Collect & Print Lab Receipt'}
            </button>
          </div>
        </form>
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              {[
                { key: 'Pending', label: `Pending (${pendingCount})` },
                { key: 'Paid', label: 'Paid / Ready' },
                { key: 'All', label: 'All Bills' },
              ].map((st) => (
                <button
                  key={st.key}
                  type="button"
                  onClick={() => setStatusFilter(st.key)}
                  className={`px-3 py-1.5 rounded-full text-xs font-bold border cursor-pointer transition ${
                    statusFilter === st.key
                      ? 'bg-[var(--hms-primary)] text-white border-[var(--hms-primary)]'
                      : 'bg-white text-[#64748B] border-slate-200'
                  }`}
                >
                  {st.label}
                </button>
              ))}

              <span className="text-slate-300 mx-1">|</span>

              {['All', 'Medicine', 'Lab', 'Discharge'].map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategoryFilter(cat)}
                  className={`px-3 py-1.5 rounded-full text-xs font-bold border cursor-pointer transition ${
                    categoryFilter === cat
                      ? 'bg-[var(--hms-primary-soft)] text-[var(--hms-primary-text)] border-[var(--hms-primary-border)]'
                      : 'bg-white text-[#64748B] border-slate-200'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            <div className="relative w-full sm:w-64">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search Bill # or Patient..."
                className="w-full pl-8 pr-3 py-2 text-xs rounded-xl border border-slate-200/80 bg-white"
              />
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-[0_4px_20px_rgba(15,23,42,0.04)] overflow-hidden">
            {loading ? (
              <div className="p-5">
                <SkeletonTable rows={5} />
              </div>
            ) : filteredItems.length === 0 ? (
              <div className="p-10 text-center text-sm text-[#64748B]">
                No bills found in Cash Counter.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[var(--hms-primary-soft)]/80 border-b border-slate-200/80 text-[11px] uppercase text-[var(--hms-primary-text)]">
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
                    {filteredItems.map((b) => (
                      <tr key={b.id} className="hover:bg-[var(--hms-primary-soft)]/40">
                        <td className="py-3 px-4 font-mono font-bold text-[var(--hms-primary-text)]">{b.billNo}</td>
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
                          ) : b.category === 'Medicine' ? (
                            <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-50 text-[#10B981] border border-emerald-200 text-xs font-bold">
                              <CheckCircle2 className="w-3.5 h-3.5" /> Paid ({b.paymentMode})
                            </span>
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
        </>
      )}

      {/* Collect Payment Right-Side Slide-Over Drawer */}
      {payDrawer && (
        <Drawer maxWidth="max-w-md">
          <div className="flex flex-col justify-between h-full gap-4">
            <div className="space-y-4">
              <div className="flex items-center justify-between border-b border-slate-200/80 pb-3">
                <div>
                  <h2 className="text-base font-bold text-[#0F172A]">Collect Payment</h2>
                  <p className="text-xs font-mono text-[var(--hms-primary-text)] font-bold">{payDrawer.billNo}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setPayDrawer(null)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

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
                <span className="text-xs font-bold uppercase tracking-wider text-[var(--hms-primary-text)]">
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

            <div className="pt-3 border-t border-slate-200/80 flex justify-end gap-2">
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
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[var(--hms-primary)] hover:bg-[var(--hms-primary-hover)] text-white text-sm font-bold cursor-pointer"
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
