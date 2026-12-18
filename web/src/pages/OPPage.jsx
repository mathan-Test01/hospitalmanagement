import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Plus, Stethoscope, CheckCircle2, Printer, Search, RotateCcw, BedDouble } from 'lucide-react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { SkeletonTable } from '../components/SkeletonLoader';
import { EmptyState } from '../components/EmptyState';
import { Modal, Drawer } from '../components/Modal';
import { Toast } from '../components/Toast';
import { RECEIPT_HEADER, RECEIPT_SUBHEADER, RECEIPT_FOOTER } from '../config/appConfig';

export default function OPPage() {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const canRegisterOP = ['Admin', 'Manager', 'Reception'].includes(user?.role);
  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [doctors, setDoctors] = useState([]);
  const [showNewModal, setShowNewModal] = useState(false);
  const [selectedAppt, setSelectedAppt] = useState(null);
  const [receiptData, setReceiptData] = useState(null);
  const [toast, setToast] = useState('');
  const [consultError, setConsultError] = useState('');
  const [nextTokenPreview, setNextTokenPreview] = useState(null);

  const todayLocal = new Date().toLocaleDateString('en-CA');
  const [selectedDate, setSelectedDate] = useState(todayLocal);
  const [lookupCode, setLookupCode] = useState('');
  const [matchedCode, setMatchedCode] = useState('');
  const [lookupStatus, setLookupStatus] = useState({ type: 'new', message: '' });

  const [form, setForm] = useState({
    fullName: '',
    age: '',
    gender: 'Male',
    phone: '',
    address: '',
    doctorId: '',
  });

  const [consultForm, setConsultForm] = useState({ diagnosis: '', prescriptionNotes: '' });

  useEffect(() => {
    if (!showNewModal || !form.doctorId) {
      setNextTokenPreview(null);
      return;
    }
    let cancelled = false;
    api
      .get(`/op/next-token?doctorId=${encodeURIComponent(form.doctorId)}&date=${encodeURIComponent(selectedDate)}`)
      .then((res) => {
        if (!cancelled) setNextTokenPreview(res.data?.nextTokenNumber ?? null);
      })
      .catch(() => {
        if (!cancelled) setNextTokenPreview(null);
      });
    return () => {
      cancelled = true;
    };
  }, [showNewModal, form.doctorId, selectedDate]);

  useEffect(() => {
    if (canRegisterOP && searchParams.get('new') === '1') {
      setShowNewModal(true);
      setSearchParams({}, { replace: true });
    }
  }, [canRegisterOP, searchParams, setSearchParams]);

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3500);
  };

  const loadData = async (dateOverride) => {
    const d = dateOverride ?? selectedDate;
    try {
      const [apptsRes, docsRes] = await Promise.all([
        api.get(`/op/appointments?date=${encodeURIComponent(d)}`),
        api.get('/op/doctors'),
      ]);
      setAppointments(Array.isArray(apptsRes.data) ? apptsRes.data : []);
      setDoctors(Array.isArray(docsRes.data) ? docsRes.data : []);
      if (docsRes.data.length && !form.doctorId) {
        setForm((f) => ({ ...f, doctorId: docsRes.data[0].id }));
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData(selectedDate);
  }, [selectedDate]);

  const resetToNewPatient = () => {
    setLookupCode('');
    setMatchedCode('');
    setLookupStatus({ type: 'new', message: '' });
    setForm((f) => ({
      ...f,
      fullName: '',
      age: '',
      gender: 'Male',
      phone: '',
      address: '',
    }));
  };

  const fetchPatientByCode = async (codeOverride) => {
    const code = (codeOverride ?? lookupCode).trim();
    if (!code) {
      resetToNewPatient();
      return;
    }
    try {
      const { data } = await api.get(`/patients/by-code/${encodeURIComponent(code)}`);
      setMatchedCode(data.patientCode);
      setLookupCode(data.patientCode);
      setLookupStatus({
        type: 'old',
        message: `Existing Patient: ${data.patientCode} (Old Visit)`,
      });
      setForm((f) => ({
        ...f,
        fullName: data.fullName || '',
        age: String(data.age ?? ''),
        gender: data.gender || 'Male',
        phone: data.phone || '',
        address: data.address || '',
      }));
    } catch {
      setMatchedCode('');
      setLookupStatus({
        type: 'not_found',
        message: 'Patient ID not found — fill details below to register as New Patient',
      });
    }
  };

  const handleCreateOP = async (e) => {
    e.preventDefault();
    const { data } = await api.post('/op-appointments', {
      patientCode: matchedCode || null,
      newPatient: {
        fullName: form.fullName,
        age: Number(form.age),
        gender: form.gender,
        phone: form.phone,
        address: form.address,
      },
      doctorId: Number(form.doctorId),
    });
    setShowNewModal(false);
    resetToNewPatient();
    setReceiptData(data);
    loadData();
  };

  const handleSaveConsult = async (e) => {
    e.preventDefault();
    setConsultError('');
    try {
      await api.put(`/op/${selectedAppt.id}/consult`, {
        status: 'Completed',
        diagnosis: consultForm.diagnosis,
        prescriptionNotes: consultForm.prescriptionNotes,
      });

      setSelectedAppt(null);
      await loadData();
      showToast('Consultation saved (Completed).');
    } catch (err) {
      setConsultError(err.response?.data?.message || 'Failed to save consultation.');
    }
  };

  const badgeClass = (status) => {
    if (status === 'Consulted' || status === 'Completed') return 'bg-emerald-50 text-emerald-800 border border-emerald-200';
    if (status === 'In-Consultation') return 'bg-[var(--hms-primary-soft)] text-[var(--hms-primary-text)] border border-slate-200';
    return 'bg-amber-50 text-amber-900 border border-amber-200';
  };

  const badgeDot = (status) => {
    if (status === 'Consulted' || status === 'Completed') return 'bg-emerald-500';
    if (status === 'In-Consultation') return 'bg-[var(--hms-primary)]';
    return 'bg-amber-500';
  };

  const formatDateDDMMYYYY = (dt) => {
    const d = new Date(dt || Date.now());
    const dd = String(d.getDate()).padStart(2, '0');
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const yyyy = d.getFullYear();
    return `${dd}-${mm}-${yyyy}`;
  };

  const formatTimeHHMMSS = (dt) => {
    const d = new Date(dt || Date.now());
    return d.toTimeString().slice(0, 8);
  };

  const openConsultModal = (appt) => {
    setConsultError('');
    setSelectedAppt(appt);
    setConsultForm({
      diagnosis: appt.diagnosis || '',
      prescriptionNotes: appt.prescriptionNotes || '',
    });
  };

  return (
    <div className="space-y-6">
      <Toast message={toast} onClose={() => setToast('')} />
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#1E293B]">OP Appointments &amp; Token Queue</h1>
          <p className="text-sm text-slate-500">Today&apos;s sequential per-doctor token queue • Consulting Fee: ₹200.00</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value || todayLocal)}
            className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-[#1E293B]"
          />
          {selectedDate !== todayLocal && (
            <button
              type="button"
              onClick={() => setSelectedDate(todayLocal)}
              className="px-3 py-2 rounded-xl bg-[var(--hms-primary-soft)] text-[var(--hms-primary-text)] text-xs font-bold cursor-pointer"
            >
              Today
            </button>
          )}
          {canRegisterOP && (
            <button
              onClick={() => {
                resetToNewPatient();
                setShowNewModal(true);
              }}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl btn-gold text-sm cursor-pointer"
            >
              <Plus className="w-4 h-4" /> New OP Token / Register
            </button>
          )}
        </div>
      </div>

      {loading && appointments.length === 0 ? (
        <SkeletonTable rows={5} cols={6} />
      ) : (
      <div className="card-elevated overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="bg-[var(--hms-primary-soft)] text-[var(--hms-primary-text)] text-xs uppercase font-bold tracking-wider border-b border-[#E2E8F0]">
            <tr>
              <th className="px-4 py-3.5">Token</th>
              <th className="px-4 py-3.5">Patient</th>
              <th className="px-4 py-3.5">Doctor</th>
              <th className="px-4 py-3.5">BILL NO</th>
              <th className="px-4 py-3.5">Status</th>
              <th className="px-4 py-3.5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {appointments.length === 0 ? (
              <tr>
                <td colSpan={6}>
                  <EmptyState
                    icon={Stethoscope}
                    title="No OP appointments yet"
                    subtitle="Register an OP patient to generate a sequential token and consulting bill."
                    action={
                      canRegisterOP ? (
                        <button
                          type="button"
                          onClick={() => {
                            resetToNewPatient();
                            setShowNewModal(true);
                          }}
                          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl btn-gold text-sm cursor-pointer"
                        >
                          <Plus className="w-4 h-4" /> New OP Token
                        </button>
                      ) : null
                    }
                  />
                </td>
              </tr>
            ) : (
            appointments.map((a) => (
              <tr key={a.id} className="hover:bg-slate-50/70 transition-colors">
                <td className="px-4 py-3.5 font-bold text-[var(--hms-primary)] tabular-nums">
                  <span className="px-2.5 py-1 rounded-lg bg-amber-50 text-amber-800 border border-amber-200 font-mono text-xs">
                    {a.dailyTokenSeq || 1}
                  </span>
                </td>
                <td className="px-4 py-3">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-[#1E293B]">{a.patientName}</span>
                    {a.patientCode && (
                      <span className="px-1.5 py-0.5 rounded bg-[var(--hms-primary-soft)] text-[var(--hms-primary)] font-mono text-[11px] font-bold">
                        {a.patientCode}
                      </span>
                    )}
                    <span className="text-[11px] text-slate-500">({a.patientStatus || 'New'})</span>
                  </div>
                  <div className="text-xs text-slate-500">
                    {a.patientAge}y • {a.patientGender} • {a.patientPhone}
                    {a.patientAddress ? ` • ${a.patientAddress}` : ''}
                  </div>
                </td>
                <td className="px-4 py-3">
                  <div className="font-medium">{a.doctorName}</div>
                  <div className="text-xs text-slate-500">{a.doctorQualification || a.specialization}</div>
                </td>
                <td className="px-4 py-3 text-xs font-semibold text-slate-700">
                  {a.billNumber || `CON/ ${53400 + a.id}`}
                </td>
                <td className="px-4 py-3">
                  <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold ${badgeClass(a.status)}`}>
                    <span className={`w-1.5 h-1.5 rounded-full ${badgeDot(a.status)}`} />
                    {a.status}
                  </span>
                </td>
                <td className="px-4 py-3 text-right">
                  <div className="inline-flex items-center justify-end gap-2">
                    {canRegisterOP && (
                      <button
                        onClick={() => setReceiptData(a)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-100 text-slate-700 hover:bg-slate-200 text-xs font-semibold cursor-pointer"
                        title="Print Consulting Token Receipt"
                      >
                        <Printer className="w-3.5 h-3.5" /> Print Token
                      </button>
                    )}
                    {user.role === 'Doctor' && (
                      <button
                        onClick={() => openConsultModal(a)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[var(--hms-primary-soft)] text-[var(--hms-primary)] hover:bg-[var(--hms-primary-tint)] text-xs font-semibold cursor-pointer"
                      >
                        <Stethoscope className="w-3.5 h-3.5" /> Consult
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))
            )}
          </tbody>
        </table>
      </div>
      )}

      {/* Register OP Drawer (New + Returning Patient Lookup) */}
      {showNewModal && (
        <Drawer maxWidth="max-w-lg">
          <form onSubmit={handleCreateOP} className="flex flex-col justify-between h-full gap-4">
            <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-[#1E293B]">Register OP Patient &amp; Generate Token</h2>
              <span className="px-2.5 py-1 rounded-lg bg-[var(--hms-primary-soft)] text-[var(--hms-primary-text)] text-xs font-bold">
                Fee: ₹200.00
              </span>
            </div>

            {/* Patient ID Lookup Bar */}
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 space-y-2">
              <label className="block text-xs font-semibold text-slate-600">
                Patient ID (Optional for New Patient)
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="Enter ID e.g. ST1001"
                  value={lookupCode}
                  onChange={(e) => setLookupCode(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      fetchPatientByCode(e.currentTarget.value);
                    }
                  }}
                  onBlur={(e) => {
                    if (e.target.value.trim()) fetchPatientByCode(e.target.value);
                  }}
                  className="flex-1 px-3 py-2 rounded-xl border border-slate-200 bg-white text-sm uppercase"
                />
                <button
                  type="button"
                  onClick={() => fetchPatientByCode()}
                  className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-[var(--hms-primary)] text-white text-xs font-bold cursor-pointer"
                >
                  <Search className="w-3.5 h-3.5" /> Fetch
                </button>
                <button
                  type="button"
                  onClick={resetToNewPatient}
                  className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" /> Clear / New Patient
                </button>
              </div>
              {lookupStatus.type === 'old' && (
                <div className="inline-block px-2.5 py-1 rounded-lg bg-[var(--hms-primary-soft)] text-[var(--hms-primary-text)] text-xs font-bold">
                  {lookupStatus.message}
                </div>
              )}
              {lookupStatus.type === 'new' && (
                <div className="inline-block px-2.5 py-1 rounded-lg bg-[var(--hms-primary-soft)] text-[var(--hms-primary)] text-xs font-semibold">
                  New Visit (ID will be auto-generated)
                </div>
              )}
              {lookupStatus.type === 'not_found' && (
                <div className="text-xs font-semibold text-rose-600">
                  {lookupStatus.message}
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <input
                required
                placeholder="Full Name"
                value={form.fullName}
                onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                className="col-span-2 px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
              <input
                required
                type="number"
                placeholder="Age"
                value={form.age}
                onChange={(e) => setForm({ ...form, age: e.target.value })}
                className="px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
              <select
                value={form.gender}
                onChange={(e) => setForm({ ...form, gender: e.target.value })}
                className="px-3 py-2 rounded-xl border border-slate-200 text-sm"
              >
                <option>Male</option>
                <option>Female</option>
                <option>Other</option>
              </select>
              <input
                required
                placeholder="Phone"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="col-span-2 px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
              <input
                required
                placeholder="Place / Address"
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
                className="col-span-2 px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
              <div className="col-span-2">
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-semibold text-slate-500">Consultant Doctor</label>
                  {nextTokenPreview != null && (
                    <span className="px-2 py-0.5 rounded-full bg-[var(--hms-primary-soft)] text-[var(--hms-primary-text)] border border-[var(--hms-primary-border)] text-[11px] font-bold tabular-nums">
                      Next Token: #{nextTokenPreview}
                    </span>
                  )}
                </div>
                <select
                  required
                  value={form.doctorId}
                  onChange={(e) => setForm({ ...form, doctorId: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                >
                  {doctors.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.qualification ? `${d.fullName} ${d.qualification}` : d.fullName}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            </div>
            <div className="sticky bottom-0 bg-white pt-3 border-t border-slate-200 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowNewModal(false)}
                className="px-4 py-2 rounded-xl text-sm font-medium text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl btn-gold text-sm cursor-pointer"
              >
                Generate Token
              </button>
            </div>
          </form>
        </Drawer>
      )}

      {/* Printable 80mm Thermal Receipt Modal ("CONSULTING TOKEN") */}
      {receiptData && (
        <Modal maxWidth="max-w-sm">
          <div className="space-y-4">
            <div
              id="thermal-receipt"
              className="mx-auto w-[302px] bg-white text-black font-mono text-[11px] leading-snug p-3 border border-dashed border-slate-300"
            >
              {/* Hospital Header */}
              <div className="text-center font-bold border-b border-black pb-2">
                <div className="text-[13px] tracking-wide">{RECEIPT_HEADER}</div>
                <div className="text-[10px] font-normal mt-0.5">{RECEIPT_SUBHEADER}</div>
              </div>

              {/* Banner Title */}
              <div className="text-center font-bold text-[13px] py-1.5 border-b border-black tracking-wider">
                CONSULTING TOKEN
              </div>

              {/* Bill Metadata (Bill No, Date, Time only — no Terms) */}
              <div className="py-1.5 border-b border-dashed border-black text-[10.5px]">
                <div>Bill No : <span className="font-bold">{receiptData.billNumber || `CON/ ${53400 + (receiptData.id || 1)}`}</span></div>
                <div className="flex justify-between">
                  <span>Date : {formatDateDDMMYYYY(receiptData.createdAt || receiptData.appointmentDate)}</span>
                  <span>Time : {formatTimeHHMMSS(receiptData.createdAt)}</span>
                </div>
              </div>

              {/* Patient & Doctor Details */}
              <div className="py-1.5 border-b border-dashed border-black space-y-0.5 text-[10.5px]">
                <div>
                  MRD. No. : <span className="font-bold">{receiptData.patientCode || receiptData.mrdNumber || `ST${1000 + (receiptData.patientId || 1)}`}</span>
                </div>
                <div>Pat. Name : <span className="font-bold">{(receiptData.patientName || '').toUpperCase()}</span></div>
                <div>Place : <span className="font-bold">{(receiptData.patientAddress || '-').toUpperCase()}</span></div>
                <div>
                  Consultant :{' '}
                  <span className="font-bold">
                    {receiptData.doctorQualification
                      ? `${receiptData.doctorName} ${receiptData.doctorQualification}`
                      : receiptData.doctorName}
                  </span>
                </div>
              </div>

              {/* Vitals Box (Left) & Token Box (Right) */}
              <div className="flex justify-between items-stretch py-2 border-b border-black gap-2">
                <div className="space-y-1.5 text-[10.5px] flex-1">
                  <div>BP : ______ mmhg</div>
                  <div>Wt : ______ Kg</div>
                  <div>Temp : ______</div>
                  <div>Pulse : ____ / minutes</div>
                </div>
                <div className="border-2 border-black px-3 py-1.5 flex flex-col items-center justify-center min-w-[84px]">
                  <div className="text-[10px] font-bold">Token No. :</div>
                  <div className="text-[26px] font-extrabold leading-tight">
                    {receiptData.dailyTokenSeq || 1}
                  </div>
                  <div className="text-[10px] font-bold">
                    {receiptData.patientStatus || 'New'}
                  </div>
                </div>
              </div>

              {/* Footer */}
              <div className="pt-2 space-y-4">
                <div className="font-bold text-[12px]">
                  Consulting Fees : Rs. 200.00
                </div>
                <div className="text-center font-bold text-[10px] pt-2 border-t border-dashed border-black">
                  {RECEIPT_FOOTER}
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setReceiptData(null)}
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

      {/* Consultation Modal (Auto-Completed + Simple Recommend IP Checkbox) */}
      {selectedAppt && (
        <Modal maxWidth="max-w-lg">
          <form onSubmit={handleSaveConsult} className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-lg font-bold text-[#1E293B]">
                  Consultation — {selectedAppt.patientName}
                </h2>
                <p className="text-xs text-slate-500">
                  {selectedAppt.patientCode || 'OP'} • Token #{selectedAppt.dailyTokenSeq || 1} • Auto-marks as{' '}
                  <strong className="text-emerald-700">Completed</strong>
                </p>
              </div>
              <span className="px-2.5 py-1 rounded-full bg-[var(--hms-primary-soft)] text-[var(--hms-primary-text)] text-[11px] font-bold">
                {selectedAppt.doctorName}
              </span>
            </div>

            {consultError && (
              <div className="p-2.5 rounded-xl bg-rose-50 text-rose-700 text-xs border border-rose-200">
                {consultError}
              </div>
            )}

            <div>
              <label className="text-xs font-semibold text-slate-600">Diagnosis / Reason</label>
              <input
                type="text"
                value={consultForm.diagnosis}
                onChange={(e) => setConsultForm({ ...consultForm, diagnosis: e.target.value })}
                placeholder="Enter diagnosis / reason for visit or admission..."
                className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-600">Prescription Notes / Medicines to Give</label>
              <textarea
                value={consultForm.prescriptionNotes}
                onChange={(e) => setConsultForm({ ...consultForm, prescriptionNotes: e.target.value })}
                placeholder="Medicines, dosage, and treatment instructions..."
                className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200 text-sm"
                rows={3}
              />
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setSelectedAppt(null)}
                className="px-4 py-2 rounded-xl text-sm font-medium text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                Close
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl btn-gold text-sm cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4" />
                Save Consultation
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
