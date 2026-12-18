import { useState } from 'react';
import { Printer, X } from 'lucide-react';
import api from '../api/client';
import { Modal, Drawer } from './Modal';
import { RECEIPT_HEADER, RECEIPT_SUBHEADER, RECEIPT_FOOTER } from '../config/appConfig';

const calcInitialDays = (admissionDate) =>
  Math.max(1, Math.ceil((Date.now() - new Date(admissionDate).getTime()) / (1000 * 60 * 60 * 24)));

const formatShortDate = (dt) =>
  new Date(dt).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });

export function DischargeModal({ admission, onClose, onDischarged }) {
  const initialDays = calcInitialDays(admission.admissionDate);
  const dailyRate = Number(admission.dailyCharge || 0);

  const [stayDays, setStayDays] = useState(initialDays);
  const [doctorVisitsCount, setDoctorVisitsCount] = useState(admission.doctorVisitsCount || 1);
  const [medicinesGiven, setMedicinesGiven] = useState(admission.medicinesGiven || '');
  const [totalOverride, setTotalOverride] = useState(
    admission.totalBillAmount > 0 ? Number(admission.totalBillAmount) : null
  );
  const [paymentMode, setPaymentMode] = useState(admission.paymentMode || 'Cash');
  const [paymentConfirmed, setPaymentConfirmed] = useState(Boolean(admission.isPaymentConfirmed));
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [savingDraft, setSavingDraft] = useState(false);
  const [receipt, setReceipt] = useState(null);

  const validDays = Math.max(1, Number(stayDays) || 1);
  const validVisits = Math.max(0, Number(doctorVisitsCount) || 0);
  const roomRentSubtotal = validDays * dailyRate;
  const doctorVisitFee = validVisits * 200;
  const calculatedTotal = roomRentSubtotal + doctorVisitFee;
  const totalPayable = totalOverride !== null ? Number(totalOverride) || 0 : calculatedTotal;

  const handlePrintPendingBill = async () => {
    setError('');
    setSavingDraft(true);
    try {
      await api.put(`/ip/admissions/${admission.id}/draft-bill`, {
        stayDays: validDays,
        doctorVisitsCount: validVisits,
        roomRentTotal: roomRentSubtotal,
        doctorVisitTotal: doctorVisitFee,
        totalAmount: totalPayable,
        totalAmountPaid: totalPayable,
        medicinesGiven,
        paymentMode,
        paymentConfirmed: false,
      });
      await api.post('/billing/invoices', {
        patientId: admission.patientId,
        patientCode: admission.patientCode || '',
        patientName: admission.patientName || '',
        category: 'Discharge',
        referenceId: admission.id,
        itemsSummary: `Room ${admission.roomNumber} (${validDays}d) + ${validVisits} Doctor Visits`,
        amount: totalPayable,
      });
      if (onDischarged) onDischarged();
    } catch {
      // Allow printing proforma even if draft save fails
    } finally {
      setSavingDraft(false);
    }

    setReceipt({
      isProforma: true,
      stayDays: validDays,
      dailyRate,
      roomRentTotal: roomRentSubtotal,
      doctorVisitsCount: validVisits,
      doctorVisitTotal: doctorVisitFee,
      totalAmount: totalPayable,
      medicinesGiven,
      paymentMode: 'Pending',
      dischargeDate: new Date().toISOString(),
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!paymentConfirmed) return;
    setError('');
    setSubmitting(true);
    try {
      const { data } = await api.post(`/ip/admissions/${admission.id}/discharge`, {
        stayDays: validDays,
        doctorVisitsCount: validVisits,
        roomRentTotal: roomRentSubtotal,
        doctorVisitTotal: doctorVisitFee,
        totalAmount: totalPayable,
        totalAmountPaid: totalPayable,
        medicinesGiven,
        paymentMode,
        paymentConfirmed: true,
      });
      setReceipt({
        ...data,
        isProforma: false,
        stayDays: validDays,
        dailyRate,
        roomRentTotal: roomRentSubtotal,
        doctorVisitsCount: validVisits,
        doctorVisitTotal: doctorVisitFee,
        totalAmount: totalPayable,
        medicinesGiven,
        paymentMode,
        dischargeDate: data.dischargeDate || new Date().toISOString(),
      });
      await api.post('/billing/invoices', {
        patientId: admission.patientId,
        patientCode: admission.patientCode || '',
        patientName: admission.patientName || '',
        category: 'Discharge',
        referenceId: admission.id,
        itemsSummary: `Room ${admission.roomNumber} (${validDays}d) + ${validVisits} Doctor Visits`,
        amount: totalPayable,
      }).catch(() => {});
      if (onDischarged) onDischarged();
    } catch (err) {
      const dataErr = err.response?.data;
      const validationMsgs = dataErr?.errors
        ? Object.values(dataErr.errors).flat().join(' ')
        : '';
      const msg =
        dataErr?.message ||
        validationMsgs ||
        dataErr?.title ||
        (err.response?.status === 403
          ? 'Permission denied (403) — your role cannot discharge patients.'
          : err.response?.status
          ? `Discharge failed (HTTP ${err.response.status}).`
          : 'Discharge failed.');
      setError(msg);
      if (msg.toLowerCase().includes('already discharged') && onDischarged) {
        onDischarged();
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (receipt) {
    return (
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

            <div className="text-center font-bold text-[11.5px] py-1 border-b border-black tracking-wider">
              {receipt.isProforma
                ? 'PROFORMA BILL • PAYMENT PENDING'
                : `DISCHARGE BILL • PAID (${receipt.paymentMode})`}
            </div>

            <div className="py-1.5 border-b border-dashed border-black space-y-0.5 text-[10.5px]">
              <div>
                Patient : <span className="font-bold">{admission.patientName}</span>{' '}
                {admission.patientCode ? `(${admission.patientCode})` : ''}
              </div>
              <div>
                Room : <span className="font-bold">{admission.roomNumber} • {admission.wardType}</span>
              </div>
              <div>
                Doctor : <span className="font-bold">{admission.doctorName}</span>
              </div>
              <div>Admitted : {formatShortDate(admission.admissionDate)}</div>
              <div>
                {receipt.isProforma ? 'Bill Date' : 'Discharged'} : {formatShortDate(receipt.dischargeDate)}
              </div>
              {!receipt.isProforma && (
                <div>
                  Payment : <span className="font-bold">{receipt.paymentMode}</span>
                </div>
              )}
            </div>

            <div className="py-1.5 border-b border-dashed border-black space-y-1 text-[10.5px]">
              <div className="flex justify-between">
                <span>Room Rent ({receipt.stayDays}d x Rs.{receipt.dailyRate})</span>
                <span className="font-bold">Rs. {receipt.roomRentTotal.toFixed(2)}</span>
              </div>
              <div className="flex justify-between">
                <span>Doctor Visit ({receipt.doctorVisitsCount} x Rs.200)</span>
                <span className="font-bold">Rs. {receipt.doctorVisitTotal.toFixed(2)}</span>
              </div>
            </div>

            <div className="py-1.5 border-b border-black flex justify-between font-bold text-[12px]">
              <span>{receipt.isProforma ? 'TOTAL PAYABLE :' : 'TOTAL PAID :'}</span>
              <span>Rs. {receipt.totalAmount.toFixed(2)}</span>
            </div>

            <div className="py-1.5 border-b border-dashed border-black text-[10px]">
              <div className="font-bold">Medicines Given:</div>
              <div>{receipt.medicinesGiven || 'As prescribed during stay'}</div>
            </div>

            <div className="text-center font-bold text-[10px] pt-3 border-t border-dashed border-black">
              {receipt.isProforma
                ? 'Please pay at the billing counter to complete discharge.'
                : RECEIPT_FOOTER}
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                if (receipt.isProforma) {
                  setReceipt(null);
                } else {
                  onClose();
                }
              }}
              className="px-4 py-2 rounded-xl text-sm font-medium text-slate-600 hover:bg-slate-100 cursor-pointer"
            >
              {receipt.isProforma ? 'Back to Summary' : 'Close'}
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
    );
  }

  return (
    <Drawer maxWidth="max-w-lg">
      <form onSubmit={handleSubmit} className="flex flex-col justify-between h-full gap-4">
        <div className="space-y-4">
          <div className="sticky top-0 bg-white z-10 flex items-center justify-between border-b border-slate-200 pb-3">
            <div>
              <h2 className="text-base font-bold text-[#0F172A]">Discharge &amp; Payment Summary</h2>
              <p className="text-xs text-[#64748B]">
                {admission.patientName} {admission.patientCode ? `(${admission.patientCode})` : ''}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
            >
              <X className="w-4 h-4" strokeWidth={1.75} />
            </button>
          </div>

          {error && (
            <div className="p-2.5 rounded-xl bg-rose-50 text-rose-700 text-xs border border-rose-200">{error}</div>
          )}

          <div className="grid grid-cols-2 gap-3 text-xs bg-slate-50 p-3.5 rounded-xl border border-slate-200">
            <div>
              <span className="text-[#64748B] block">Admitted Room &amp; Ward</span>
              <strong className="text-[#0F172A]">
                Room {admission.roomNumber} • {admission.wardType}
              </strong>
            </div>
            <div>
              <span className="text-[#64748B] block">Attending Doctor</span>
              <strong className="text-[#0F172A]">
                {admission.doctorName} {admission.doctorQualification || ''}
              </strong>
            </div>
            <div>
              <label className="text-[#64748B] block mb-1">Stay Days (₹{dailyRate}/day)</label>
              <input
                type="number"
                min="1"
                required
                value={stayDays}
                onChange={(e) => {
                  setStayDays(e.target.value);
                  setTotalOverride(null);
                }}
                className="w-28 px-3 py-1.5 text-xs font-bold tabular-nums"
              />
            </div>
            <div>
              <label className="text-[#64748B] block mb-1">Doctor Visits (₹200/visit)</label>
              <input
                type="number"
                min="0"
                required
                value={doctorVisitsCount}
                onChange={(e) => {
                  setDoctorVisitsCount(e.target.value);
                  setTotalOverride(null);
                }}
                className="w-28 px-3 py-1.5 text-xs font-bold tabular-nums"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#64748B] mb-1">
              Medicines Given (Names Only)
            </label>
            <input
              type="text"
              placeholder="e.g. Paracetamol 500mg, Pantoprazole 40mg"
              value={medicinesGiven}
              onChange={(e) => setMedicinesGiven(e.target.value)}
              className="w-full px-3 py-2 text-xs"
            />
          </div>

          {/* Live Itemized Breakdown + Payment Confirmation */}
          <div className="rounded-xl bg-[var(--hms-primary-soft)] border border-[var(--hms-primary-border)] p-4 space-y-3">
            <div className="space-y-1.5 text-xs border-b border-[var(--hms-primary-border)]/70 pb-2.5">
              <div className="flex justify-between text-[#64748B]">
                <span>Room Rent ({validDays}d × ₹{dailyRate.toLocaleString('en-IN')}):</span>
                <strong className="text-[#0F172A] tabular-nums">₹{roomRentSubtotal.toLocaleString('en-IN')}</strong>
              </div>
              <div className="flex justify-between text-[#64748B]">
                <span>Doctor Visits ({validVisits} × ₹200):</span>
                <strong className="text-[var(--hms-primary)] tabular-nums">+ ₹{doctorVisitFee.toLocaleString('en-IN')}</strong>
              </div>
            </div>

            <div className="flex items-center justify-between gap-3">
              <div className="text-xs font-bold text-[var(--hms-primary)] uppercase tracking-wider">
                Total Amount Payable (₹)
              </div>
              <input
                type="number"
                min="0"
                step="0.01"
                required
                value={totalPayable}
                onChange={(e) => setTotalOverride(e.target.value)}
                className="w-36 px-3 py-1.5 text-right font-bold text-base tabular-nums"
              />
            </div>

            <div className="flex items-center justify-between gap-3 pt-2.5 border-t border-[var(--hms-primary-border)]/70">
              <label className="flex items-center gap-2 text-xs font-semibold text-[#0F172A] cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={paymentConfirmed}
                  onChange={(e) => setPaymentConfirmed(e.target.checked)}
                  className="w-4 h-4 cursor-pointer"
                />
                Payment Received / Confirmed
              </label>

              <select
                value={paymentMode}
                onChange={(e) => setPaymentMode(e.target.value)}
                className="px-3 py-1.5 text-xs font-semibold"
              >
                <option value="Cash">Cash</option>
                <option value="UPI">UPI</option>
                <option value="Card">Card</option>
              </select>
            </div>
          </div>
        </div>

        <div className="sticky bottom-0 bg-white pt-3 border-t border-slate-200 flex flex-wrap justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-2 rounded-xl text-xs font-semibold text-[#64748B] hover:bg-slate-100 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={savingDraft || submitting}
            onClick={handlePrintPendingBill}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-slate-200 hover:border-[var(--hms-primary-border)] text-slate-700 text-xs font-bold cursor-pointer transition"
          >
            <Printer className="w-3.5 h-3.5 text-slate-500" />
            {savingDraft ? 'Preparing...' : 'Print Bill (Unpaid)'}
          </button>
          <button
            type="submit"
            disabled={!paymentConfirmed || submitting}
            className="px-4 py-2 rounded-xl btn-gold text-xs font-bold cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
          >
            {submitting ? 'Processing...' : 'Confirm & Discharge Patient'}
          </button>
        </div>
      </form>
    </Drawer>
  );
}
