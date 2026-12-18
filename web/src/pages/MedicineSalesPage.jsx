import { useEffect, useRef, useState } from 'react';
import { Search, Plus, Trash2, Printer, Receipt, RotateCcw, CheckCircle2, BedDouble, Send, FlaskConical } from 'lucide-react';
import api from '../api/client';
import { SkeletonTable } from '../components/SkeletonLoader';
import { EmptyState } from '../components/EmptyState';
import { Modal } from '../components/Modal';
import { Toast } from '../components/Toast';
import { RECEIPT_HEADER, RECEIPT_FOOTER } from '../config/appConfig';

export default function MedicineSalesPage({ onViewRecentBills }) {
  const [medicines, setMedicines] = useState([]);
  const [salesHistory, setSalesHistory] = useState([]);
  const [loading, setLoading] = useState(true);

  const [patientCodeInput, setPatientCodeInput] = useState('');
  const [patientName, setPatientName] = useState('');
  const [patientPhone, setPatientPhone] = useState('');
  const [patientLookupMsg, setPatientLookupMsg] = useState('');

  const [medSearch, setMedSearch] = useState('');
  const [highlightedIdx, setHighlightedIdx] = useState(0);
  const medSearchRef = useRef(null);
  const [cart, setCart] = useState([]);
  const [pendingIpRequests, setPendingIpRequests] = useState([]);
  const [activeIpRequestId, setActiveIpRequestId] = useState(null);
  const [billingMode, setBillingMode] = useState('medicine'); // medicine | lab
  const [labTestNames, setLabTestNames] = useState('');
  const [labAmount, setLabAmount] = useState('');
  const [toast, setToast] = useState('');
  const [billingNotice, setBillingNotice] = useState('');
  const [error, setError] = useState('');
  const [billReceipt, setBillReceipt] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3500);
  };

  const loadData = async () => {
    const today = new Date().toISOString().slice(0, 10);
    try {
      const [mRes, sRes, ipReqRes] = await Promise.all([
        api.get('/medicines'),
        api.get(`/pharmacy/sales?date=${today}`),
        api.get('/pharmacy/ip-requests?status=Pending').catch(() => ({ data: [] })),
      ]);
      setMedicines(Array.isArray(mRes.data) ? mRes.data : []);
      setSalesHistory(Array.isArray(sRes.data) ? sRes.data : []);
      setPendingIpRequests(Array.isArray(ipReqRes.data) ? ipReqRes.data : []);
    } catch {
      setMedicines([]);
      setSalesHistory([]);
      setPendingIpRequests([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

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
    } catch (err) {
      setPatientLookupMsg(
        err?.response?.status === 403
          ? 'Access denied (403) while looking up Patient ID'
          : 'Patient ID not found — enter walk-in details'
      );
    }
  };

  const resetForm = () => {
    setPatientCodeInput('');
    setPatientName('');
    setPatientPhone('');
    setPatientLookupMsg('');
    setCart([]);
    setActiveIpRequestId(null);
    setBillingNotice('');
    setError('');
  };

  const handleLoadIpRequest = (req) => {
    setError('');
    setPatientCodeInput(req.patientCode || '');
    setPatientName(req.patientName || '');
    setPatientPhone('');
    setPatientLookupMsg(`Room ${req.roomNumber} • Requested by ${req.requestedByNurseName}`);
    setActiveIpRequestId(req.id);

    let items = [];
    try {
      items = JSON.parse(req.itemsJson || '[]');
    } catch {
      items = [];
    }

    const loadedCart = items
      .map((it) => {
        const med = medicines.find((m) => m.id === it.medicineId);
        const avail = med ? med.stockQuantity : 0;
        return {
          medicineId: it.medicineId,
          name: med ? med.name : it.medicineName,
          batchNo: med ? med.batchNo : it.batchNo || '',
          unitPrice: med ? med.unitPrice : it.unitPrice || 0,
          availableStock: avail,
          quantity: avail > 0 ? Math.min(Number(it.quantity || 1), avail) : Number(it.quantity || 1),
        };
      })
      .filter((c) => c.medicineId);

    setCart(loadedCart);
  };

  const filteredMeds = medicines.filter((m) => {
    const q = medSearch.trim().toLowerCase();
    return (
      !q ||
      m.name.toLowerCase().includes(q) ||
      (m.batchNo || '').toLowerCase().includes(q) ||
      (m.category || '').toLowerCase().includes(q)
    );
  });

  const handleMedSearchKeyDown = (e) => {
    if (filteredMeds.length === 0) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightedIdx((prev) => (prev + 1) % filteredMeds.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightedIdx((prev) => (prev - 1 + filteredMeds.length) % filteredMeds.length);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const target = filteredMeds[highlightedIdx] || filteredMeds[0];
      if (!target) return;
      if (target.stockQuantity <= 0) {
        setError(`${target.name} is out of stock.`);
        return;
      }
      addToCart(target);
      setMedSearch('');
      setHighlightedIdx(0);
      medSearchRef.current?.focus();
    }
  };

  const addToCart = (med) => {
    setError('');
    if (med.stockQuantity <= 0) return;

    setCart((prev) => {
      const existing = prev.find((c) => c.medicineId === med.id);
      if (existing) {
        if (existing.quantity + 1 > med.stockQuantity) {
          setError(`Cannot exceed available stock (${med.stockQuantity}) for ${med.name}.`);
          return prev;
        }
        return prev.map((c) =>
          c.medicineId === med.id ? { ...c, quantity: c.quantity + 1 } : c
        );
      }
      return [
        ...prev,
        {
          medicineId: med.id,
          name: med.name,
          batchNo: med.batchNo,
          unitPrice: med.unitPrice,
          availableStock: med.stockQuantity,
          quantity: 1,
        },
      ];
    });
  };

  const updateCartQty = (medicineId, rawVal) => {
    setError('');
    const digits = String(rawVal).replace(/\D/g, '');
    if (digits === '') {
      setCart((prev) =>
        prev.map((c) => (c.medicineId === medicineId ? { ...c, quantity: '' } : c))
      );
      return;
    }
    const qty = Number(digits);
    setCart((prev) =>
      prev.map((c) => {
        if (c.medicineId !== medicineId) return c;
        if (qty > c.availableStock) {
          setError(`Only ${c.availableStock} units available for ${c.name}.`);
          return { ...c, quantity: c.availableStock };
        }
        return { ...c, quantity: qty };
      })
    );
  };

  const finalizeCartQty = (medicineId) => {
    setCart((prev) =>
      prev.map((c) => {
        if (c.medicineId !== medicineId) return c;
        const num = Number(c.quantity);
        if (!c.quantity || Number.isNaN(num) || num < 1) {
          return { ...c, quantity: 1 };
        }
        if (num > c.availableStock) {
          return { ...c, quantity: c.availableStock };
        }
        return { ...c, quantity: num };
      })
    );
  };

  const removeFromCart = (medicineId) => {
    setCart((prev) => prev.filter((c) => c.medicineId !== medicineId));
  };

  const grandTotal = cart.reduce((sum, item) => sum + item.unitPrice * Number(item.quantity || 0), 0);

  const handleGenerateMedicineBill = async (e) => {
    e.preventDefault();
    setError('');
    if (!patientName.trim()) {
      setError('Please enter a Patient Name or fetch a Patient ID.');
      return;
    }
    if (cart.length === 0) {
      setError('Please add at least one medicine to the bill cart.');
      return;
    }
    setSubmitting(true);
    try {
      const itemsSummary = cart.map((c) => `${c.name} ×${c.quantity}`).join(', ');
      const receiptItems = cart.map((c) => ({
        medicineId: c.medicineId,
        medicineName: c.name,
        quantity: Number(c.quantity || 1),
        unitPrice: Number(c.unitPrice || 0),
        lineTotal: Number(c.unitPrice || 0) * Number(c.quantity || 1),
      }));
      const { data } = await api.post('/billing/invoices', {
        patientCode: patientCodeInput.trim() || null,
        patientName: patientName.trim(),
        category: 'Medicine',
        referenceId: activeIpRequestId || null,
        itemsSummary,
        itemsJson: JSON.stringify(receiptItems),
        amount: grandTotal,
      });
      if (activeIpRequestId) {
        await api.put(`/pharmacy/ip-requests/${activeIpRequestId}/dispense`).catch(() => {});
      }
      resetForm();
      await loadData();
      setBillReceipt({
        billNumber: data.billNo,
        saleDate: data.createdAt || new Date().toISOString(),
        patientName: data.patientName,
        patientCode: data.patientCode,
        category: 'Medicine',
        paymentStatus: data.paymentStatus || 'Pending',
        items: receiptItems,
        totalAmount: data.amount,
      });
      showToast(`${data.billNo} generated — print receipt & mark paid in Recent Bills.`);
      setBillingNotice(`${data.billNo} sent to Billing Queue — collect payment at Reception Cash Counter.`);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to generate bill.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleGenerateLabBill = async (e) => {
    e.preventDefault();
    setError('');
    if (!patientName.trim()) {
      setError('Please enter a Patient Name or fetch a Patient ID.');
      return;
    }
    if (!labTestNames.trim() || Number(labAmount) <= 0) {
      setError('Please enter Lab Test name(s) and a valid fee.');
      return;
    }
    setSubmitting(true);
    try {
      const fee = Number(labAmount);
      const { data } = await api.post('/billing/invoices', {
        patientCode: patientCodeInput.trim() || null,
        patientName: patientName.trim(),
        category: 'Lab',
        itemsSummary: labTestNames.trim(),
        amount: fee,
      });
      const testLabel = labTestNames.trim();
      setLabTestNames('');
      setLabAmount('');
      resetForm();
      await loadData();
      setBillReceipt({
        billNumber: data.billNo,
        saleDate: data.createdAt || new Date().toISOString(),
        patientName: data.patientName,
        patientCode: data.patientCode,
        category: 'Lab',
        paymentStatus: data.paymentStatus || 'Pending',
        items: [{ medicineName: testLabel, quantity: 1, unitPrice: fee, lineTotal: fee }],
        totalAmount: data.amount,
      });
      showToast(`${data.billNo} generated — print receipt & mark paid in Recent Bills.`);
      setBillingNotice(`${data.billNo} sent to Billing Queue — collect payment at Reception Cash Counter.`);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to generate lab bill.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCompleteSale = async (e) => {
    e.preventDefault();
    setError('');
    if (!patientName.trim()) {
      setError('Please enter a Patient Name or fetch a Patient ID.');
      return;
    }
    if (cart.length === 0) {
      setError('Please add at least one medicine to the bill cart.');
      return;
    }
    for (const item of cart) {
      if (item.quantity > item.availableStock) {
        setError(`Insufficient stock for ${item.name} (Available: ${item.availableStock}).`);
        return;
      }
    }

    setSubmitting(true);
    try {
      const { data } = await api.post('/pharmacy/sales', {
        patientCode: patientCodeInput.trim() || null,
        patientName: patientName.trim(),
        patientPhone: patientPhone.trim(),
        items: cart.map((c) => ({ medicineId: c.medicineId, quantity: c.quantity })),
      });
      if (activeIpRequestId) {
        await api.put(`/pharmacy/ip-requests/${activeIpRequestId}/dispense`).catch(() => {});
      }
      resetForm();
      await loadData();
      setBillReceipt(data);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to complete sale.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <Toast message={toast} onClose={() => setToast('')} />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#1E293B]">Medicine Billing (POS)</h1>
          <p className="text-sm text-slate-500">
            Create Medicine bills, print 80mm slip for Reception Cash Counter, and hand over paid orders in Recent Bills
          </p>
        </div>
      </div>

      {billingNotice && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center justify-between gap-3">
          <span>{billingNotice}</span>
          <div className="flex items-center gap-3 shrink-0">
            {onViewRecentBills && (
              <button
                type="button"
                onClick={onViewRecentBills}
                className="text-[var(--hms-primary)] hover:underline font-bold cursor-pointer"
              >
                View Recent Bills →
              </button>
            )}
            <button type="button" onClick={() => setBillingNotice('')} className="text-emerald-600 cursor-pointer">
              ✕
            </button>
          </div>
        </div>
      )}

      {pendingIpRequests.length > 0 && (
        <div className="bg-white rounded-2xl border border-orange-200 shadow-[0_4px_20px_rgba(15,23,42,0.04)] p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div className="inline-flex items-center gap-2">
              <span className="h-7 w-7 rounded-full bg-orange-50 text-[#F97316] flex items-center justify-center">
                <BedDouble className="w-4 h-4" />
              </span>
              <h2 className="text-sm font-bold text-[#0F172A]">
                Pending IP Requests ({pendingIpRequests.length})
              </h2>
            </div>
            <span className="text-[11px] font-semibold text-[#64748B]">
              Ward nurse medicine orders ready for billing
            </span>
          </div>

          <div className="divide-y divide-slate-100 border border-slate-100 rounded-xl overflow-hidden">
            {pendingIpRequests.map((req) => {
              let items = [];
              try {
                items = JSON.parse(req.itemsJson || '[]');
              } catch {
                items = [];
              }
              const isLoaded = activeIpRequestId === req.id;
              return (
                <div
                  key={req.id}
                  className={`px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs ${
                    isLoaded ? 'bg-[var(--hms-primary-soft)]/60' : 'bg-white hover:bg-slate-50/70'
                  }`}
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="px-2 py-0.5 rounded-full bg-orange-50 text-[#F97316] border border-orange-200 font-bold text-[10px]">
                        Room {req.roomNumber || 'IP'}
                      </span>
                      <span className="font-bold text-[#0F172A]">
                        {req.patientName} {req.patientCode ? `(${req.patientCode})` : ''}
                      </span>
                      <span className="text-[#64748B]">• By {req.requestedByNurseName}</span>
                    </div>
                    <div className="text-[#64748B] truncate">
                      {items.map((it) => `${it.medicineName} ×${it.quantity}`).join(', ')}
                      {req.notes ? ` • Note: ${req.notes}` : ''}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleLoadIpRequest(req)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition shrink-0 ${
                      isLoaded
                        ? 'bg-[#10B981] text-white'
                        : 'bg-[var(--hms-primary)] hover:bg-[var(--hms-primary-hover)] text-white'
                    }`}
                  >
                    {isLoaded ? 'Loaded in Cart ✓' : 'Load to Bill'}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {error && (
        <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm font-semibold">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: Medicine Selector */}
        <div className="lg:col-span-5 bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs space-y-3">
          <h2 className="text-sm font-bold text-[var(--hms-primary)] uppercase tracking-wide">
            1. Select Medicines (Live Stock)
          </h2>
          <div className="relative">
            <Search className="w-4 h-4 text-[var(--hms-secondary)] absolute left-3 top-2.5" />
            <input
              ref={medSearchRef}
              type="text"
              placeholder="Search medicine name, batch, category... (Enter to add)"
              value={medSearch}
              onChange={(e) => {
                setMedSearch(e.target.value);
                setHighlightedIdx(0);
              }}
              onKeyDown={handleMedSearchKeyDown}
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
          </div>

          <div className="max-h-96 overflow-y-auto divide-y divide-slate-100 border border-slate-200/80 rounded-xl">
            {filteredMeds.map((m, idx) => {
              const outOfStock = m.stockQuantity <= 0;
              const isHighlighted = medSearch.trim() !== '' && idx === highlightedIdx;
              return (
                <div
                  key={m.id}
                  className={`p-3 flex items-center justify-between gap-2 transition-colors ${
                    isHighlighted
                      ? 'bg-[var(--hms-primary-soft)]/70 ring-1 ring-inset ring-[var(--hms-primary-border)]'
                      : 'hover:bg-slate-50/50'
                  }`}
                >
                  <div>
                    <div className="font-semibold text-sm text-[#1E293B]">{m.name}</div>
                    <div className="text-xs text-slate-500">
                      {m.batchNo} • ₹{Number(m.unitPrice).toFixed(2)} •{' '}
                      <span className={outOfStock ? 'text-rose-600 font-bold' : 'text-emerald-700 font-semibold'}>
                        {outOfStock ? 'Out of Stock' : `Avail: ${m.stockQuantity}`}
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={outOfStock}
                    onClick={() => addToCart(m)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[var(--hms-primary-soft)] hover:bg-[var(--hms-primary-tint)] text-[var(--hms-primary)] text-xs font-bold cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    <Plus className="w-3.5 h-3.5" /> Add
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right: Patient Details + Cart Builder */}
        <form
          onSubmit={handleGenerateMedicineBill}
          className="lg:col-span-7 bg-white rounded-2xl p-5 border border-slate-200/80 shadow-xs space-y-4 flex flex-col justify-between"
        >
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-[var(--hms-primary)] uppercase tracking-wide">
                2. Patient Details &amp; Bill Cart
              </h2>
              <button
                type="button"
                onClick={resetForm}
                className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-slate-800 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" /> Reset
              </button>
            </div>

            {/* Patient ID Lookup or Walk-in */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 bg-slate-50 p-3 rounded-xl border border-slate-200/80">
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
                  className="w-full px-2.5 py-2 rounded-xl border border-slate-200 bg-white text-xs uppercase"
                />
                <button
                  type="button"
                  onClick={handleFetchPatient}
                  className="px-2.5 py-2 rounded-xl bg-[var(--hms-primary)] text-white text-xs font-bold cursor-pointer shrink-0"
                >
                  Fetch
                </button>
              </div>
              <input
                required
                placeholder="Patient / Walk-in Name *"
                value={patientName}
                onChange={(e) => setPatientName(e.target.value)}
                className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs"
              />
              <input
                placeholder="Phone"
                value={patientPhone}
                onChange={(e) => setPatientPhone(e.target.value)}
                className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs"
              />
              {patientLookupMsg && (
                <div className="sm:col-span-3 text-[11px] font-semibold text-[var(--hms-primary)]">
                  {patientLookupMsg}
                </div>
              )}
            </div>

            {/* Cart Table */}
            <div className="border border-slate-200/80 rounded-xl overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-[var(--hms-primary-soft)]/70 text-[var(--hms-primary)] uppercase font-semibold">
                  <tr>
                    <th className="px-3 py-2.5">Medicine</th>
                    <th className="px-3 py-2.5">Price</th>
                    <th className="px-3 py-2.5">Qty</th>
                    <th className="px-3 py-2.5 text-right">Line Total</th>
                    <th className="px-3 py-2.5" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {cart.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-3 py-6 text-center text-slate-400">
                        Select medicines from the left panel to build the bill
                      </td>
                    </tr>
                  ) : (
                    cart.map((item) => (
                      <tr key={item.medicineId}>
                        <td className="px-3 py-2 font-semibold text-[#1E293B]">
                          {item.name}
                          <span className="block text-[10px] text-slate-500">
                            {item.batchNo} • Avail: {item.availableStock}
                          </span>
                        </td>
                        <td className="px-3 py-2">₹{Number(item.unitPrice).toFixed(2)}</td>
                        <td className="px-3 py-2">
                          <input
                            type="text"
                            inputMode="numeric"
                            pattern="[0-9]*"
                            value={item.quantity}
                            onChange={(e) => updateCartQty(item.medicineId, e.target.value)}
                            onBlur={() => finalizeCartQty(item.medicineId)}
                            className="w-16 px-2 py-1 rounded-lg border border-slate-200 text-xs font-bold text-center tabular-nums"
                          />
                        </td>
                        <td className="px-3 py-2 text-right font-bold text-[#1E293B] tabular-nums">
                          ₹{(item.unitPrice * Number(item.quantity || 0)).toFixed(2)}
                        </td>
                        <td className="px-3 py-2 text-right">
                          <button
                            type="button"
                            onClick={() => removeFromCart(item.medicineId)}
                            className="text-rose-500 hover:text-rose-700 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div className="pt-3 border-t border-slate-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="px-4 py-2 rounded-xl bg-[var(--hms-primary-soft)] border border-slate-200">
              <span className="text-xs font-semibold text-[var(--hms-primary)] uppercase">Grand Total: </span>
              <span className="text-xl font-extrabold text-[#0F172A] tabular-nums">₹{grandTotal.toFixed(2)}</span>
            </div>
            <button
              type="submit"
              disabled={submitting || cart.length === 0}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[var(--hms-primary)] hover:bg-[var(--hms-primary-hover)] text-white text-xs font-bold cursor-pointer disabled:opacity-50"
            >
              <Printer className="w-4 h-4" />
              {submitting ? 'Generating...' : 'Generate & Print Bill'}
            </button>
          </div>
        </form>
      </div>

      {/* Today's Medicine Sales History */}
      <div className="card-elevated overflow-x-auto">
        <div className="px-5 py-3.5 bg-[var(--hms-primary-soft)] font-bold text-sm text-[var(--hms-primary-text)] flex items-center gap-2 border-b border-[#E2E8F0]">
          <Receipt className="w-4 h-4" /> Today&apos;s Medicine Sales History
        </div>
        <table className="w-full text-sm text-left">
          <thead className="bg-[var(--hms-primary-soft)]/70 text-[var(--hms-primary-text)] text-xs uppercase font-bold tracking-wider border-b border-[#E2E8F0]">
            <tr>
              <th className="px-4 py-3.5">Bill No</th>
              <th className="px-4 py-3.5">Patient</th>
              <th className="px-4 py-3.5">Items</th>
              <th className="px-4 py-3.5">Total Amount</th>
              <th className="px-4 py-3.5 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {salesHistory.length === 0 ? (
              <tr>
                <td colSpan={5}>
                  <EmptyState
                    icon={Receipt}
                    title="No medicine sales today"
                    subtitle="Add medicines to the bill above and complete a sale to generate a pharmacy receipt."
                  />
                </td>
              </tr>
            ) : (
              salesHistory.map((s) => (
                <tr key={s.id} className="hover:bg-slate-50/70 transition-colors">
                  <td className="px-4 py-3.5 font-bold text-[var(--hms-primary)] tabular-nums">{s.billNumber}</td>
                  <td className="px-4 py-3">
                    <div className="font-semibold text-[#1E293B]">
                      {s.patientName} {s.patientCode ? `(${s.patientCode})` : ''}
                    </div>
                    <div className="text-xs text-slate-500">{s.patientPhone}</div>
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600">
                    {s.items?.map((i) => `${i.medicineName} x${i.quantity}`).join(', ') || '-'}
                  </td>
                  <td className="px-4 py-3 font-bold text-emerald-700">₹{Number(s.totalAmount).toFixed(2)}</td>
                  <td className="px-4 py-3 text-right">
                    <button
                      onClick={() => setBillReceipt(s)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold cursor-pointer"
                    >
                      <Printer className="w-3.5 h-3.5" /> Reprint Bill
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Printable Pharmacy Bill Modal */}
      {billReceipt && (
        <Modal maxWidth="max-w-sm">
          <div className="space-y-4">
            <div
              id="thermal-receipt"
              className="mx-auto w-[302px] bg-white text-black font-mono text-[11px] leading-snug p-3 border border-dashed border-slate-300"
            >
              <div className="text-center font-bold border-b border-black pb-2">
                <div className="text-[13px] tracking-wide">{RECEIPT_HEADER}</div>
                <div className="text-[10px] font-normal">
                  {billReceipt.category === 'Lab' ? 'LAB TEST BILL' : 'PHARMACY BILL'} •{' '}
                  {billReceipt.paymentStatus === 'Pending' ? 'UNPAID' : 'PAID'}
                </div>
              </div>

              <div className="py-1.5 border-b border-dashed border-black text-[10.5px] space-y-0.5">
                <div className="flex justify-between">
                  <span>Bill No: <strong>{billReceipt.billNumber}</strong></span>
                  <span>{new Date(billReceipt.saleDate).toLocaleDateString()}</span>
                </div>
                <div>
                  Patient: <strong>{billReceipt.patientName}</strong>{' '}
                  {billReceipt.patientCode ? `(${billReceipt.patientCode})` : ''}
                </div>
                {billReceipt.patientPhone && <div>Ph: {billReceipt.patientPhone}</div>}
              </div>

              <div className="py-1.5 border-b border-black text-[10px]">
                <div className="flex justify-between font-bold border-b border-dashed border-black pb-1 mb-1">
                  <span className="flex-1">Item</span>
                  <span className="w-8 text-center">Qty</span>
                  <span className="w-12 text-right">Rate</span>
                  <span className="w-14 text-right">Amt</span>
                </div>
                {billReceipt.items?.map((item, idx) => (
                  <div key={idx} className="flex justify-between py-0.5">
                    <span className="flex-1 pr-1 truncate">{item.medicineName}</span>
                    <span className="w-8 text-center">{item.quantity}</span>
                    <span className="w-12 text-right">{Number(item.unitPrice).toFixed(0)}</span>
                    <span className="w-14 text-right font-bold">{Number(item.lineTotal).toFixed(2)}</span>
                  </div>
                ))}
              </div>

              <div className="pt-2 space-y-3">
                <div className="flex justify-between font-bold text-[12px]">
                  <span>GRAND TOTAL :</span>
                  <span>Rs. {Number(billReceipt.totalAmount).toFixed(2)}</span>
                </div>
                <div className="text-center font-bold text-[10px] pt-2 border-t border-dashed border-black">
                  {RECEIPT_FOOTER}
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setBillReceipt(null)}
                className="px-4 py-2 rounded-xl text-sm font-medium text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl btn-gold font-bold text-sm cursor-pointer"
              >
                <Printer className="w-4 h-4" /> Print Bill
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
