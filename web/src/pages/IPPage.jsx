import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { BedDouble, Plus, ClipboardEdit, LogOut, UserCheck, Users, CalendarClock, X, Pill, Send, Trash2 } from 'lucide-react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { SkeletonCards } from '../components/SkeletonLoader';
import { Modal, Drawer } from '../components/Modal';
import { DischargeModal } from '../components/DischargeModal';

const FLOORS = ['1st Floor', '2nd Floor', '3rd Floor'];

const getStayDays = (admissionDate) =>
  Math.max(1, Math.ceil((Date.now() - new Date(admissionDate).getTime()) / (1000 * 60 * 60 * 24)));

const formatAdmittedDateTime = (dt) => {
  const d = new Date(dt);
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  const time = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  return `${dd}-${mm}-${yyyy}, ${time}`;
};

const formatShortDate = (dt) =>
  new Date(dt).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });

export default function IPPage() {
  const { user } = useAuth();
  const restrictedFloor =
    user?.role === 'Nurse' && ['1st Floor', '2nd Floor', '3rd Floor'].includes(user?.assignedFloor)
      ? user.assignedFloor
      : null;
  const visibleFloors = restrictedFloor ? [restrictedFloor] : FLOORS;
  const [searchParams] = useSearchParams();
  const initialTab = searchParams.get('tab') === 'nurses' ? 'nurses' : 'ward';
  const [activeTab, setActiveTab] = useState(initialTab); // 'ward' | 'nurses'

  useEffect(() => {
    if (searchParams.get('tab') === 'nurses') {
      setActiveTab('nurses');
    }
  }, [searchParams]);
  const [rooms, setRooms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [admissions, setAdmissions] = useState([]);
  const [patients, setPatients] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [nurses, setNurses] = useState([]);
  const [floorAllocations, setFloorAllocations] = useState([]);

  const [showAdmit, setShowAdmit] = useState(false);
  const [logTarget, setLogTarget] = useState(null);
  const [logForm, setLogForm] = useState({ vitals: '', medicineGivenNote: '', notes: '' });
  const [editAdmission, setEditAdmission] = useState(null);
  const [reassignAdmission, setReassignAdmission] = useState(null);
  const [dischargeTarget, setDischargeTarget] = useState(null);
  const [selectedRoomId, setSelectedRoomId] = useState(null);

  const [dischargeForm, setDischargeForm] = useState({
    doctorVisitsCount: 1,
    medicinesGiven: '',
    totalAmountPaid: 0,
    paymentMode: 'Cash',
    paymentConfirmed: false,
  });
  const [dischargeError, setDischargeError] = useState('');

  const [admitForm, setAdmitForm] = useState({
    patientId: '',
    roomType: 'Single Room',
    roomId: '',
    doctorId: '',
    dayNurseId: '',
    nightNurseId: '',
  });
  const [admitError, setAdmitError] = useState('');

  const [notesForm, setNotesForm] = useState({ diagnosis: '', vitalsSummary: '', nursingNotes: '' });
  const [reassignForm, setReassignForm] = useState({ dayNurseId: '', nightNurseId: '' });
  const [reassignError, setReassignError] = useState('');

  // IP Nurse-to-Pharmacy Medicine Request state
  const [medicines, setMedicines] = useState([]);
  const [medSearch, setMedSearch] = useState('');
  const [selectedMedId, setSelectedMedId] = useState('');
  const [medQty, setMedQty] = useState('1');
  const [medCart, setMedCart] = useState([]);
  const [medNote, setMedNote] = useState('');
  const [medSending, setMedSending] = useState(false);
  const [medNotice, setMedNotice] = useState('');
  const [ipMedRequests, setIpMedRequests] = useState({});

  const loadData = async () => {
    try {
      const [rRes, aRes, pRes, dRes, nRes, allocRes, medRes] = await Promise.all([
        api.get('/ip/rooms').catch(() => ({ data: [] })),
        api.get('/ip/admissions?status=Admitted').catch(() => ({ data: [] })),
        api.get('/op/patients').catch(() => ({ data: [] })),
        api.get('/op/doctors').catch(() => ({ data: [] })),
        api.get('/nurses/availability').catch(() => ({ data: [] })),
        api.get('/roster/allocations').catch(() => ({ data: { allocations: [] } })),
        api.get('/medicines').catch(() => ({ data: [] })),
      ]);
      setRooms(Array.isArray(rRes.data) ? rRes.data : []);
      setAdmissions(Array.isArray(aRes.data) ? aRes.data : []);
      setPatients(Array.isArray(pRes.data) ? pRes.data : []);
      setDoctors(Array.isArray(dRes.data) ? dRes.data : []);
      setNurses(Array.isArray(nRes.data) ? nRes.data : []);
      setMedicines(Array.isArray(medRes.data) ? medRes.data : []);
      const allocs = allocRes.data?.allocations || [];
      setFloorAllocations(allocs.filter((al) => al.stationType === 'FloorWard'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const loadAdmissionMedRequests = async (admissionId) => {
    try {
      const res = await api.get(`/ip/admissions/${admissionId}/medicine-requests`);
      setIpMedRequests((prev) => ({ ...prev, [admissionId]: Array.isArray(res.data) ? res.data : [] }));
    } catch {
      // ignore if unavailable
    }
  };

  useEffect(() => {
    if (!selectedRoomId) return;
    const roomAdms = admissions.filter((a) => a.roomId === selectedRoomId);
    roomAdms.forEach((a) => loadAdmissionMedRequests(a.id));
    setMedCart([]);
    setMedNote('');
    setMedSearch('');
    setSelectedMedId('');
    setMedQty('1');
    setMedNotice('');
  }, [selectedRoomId]);

  const handleAddMedToOrder = () => {
    const med = medicines.find((m) => String(m.id) === String(selectedMedId));
    if (!med) return;
    const qty = Math.max(1, Number(medQty || 1));
    setMedCart((prev) => {
      const existing = prev.find((item) => item.medicineId === med.id);
      if (existing) {
        return prev.map((item) =>
          item.medicineId === med.id ? { ...item, quantity: item.quantity + qty } : item
        );
      }
      return [
        ...prev,
        {
          medicineId: med.id,
          medicineName: med.name,
          quantity: qty,
          unitPrice: med.unitPrice,
          batchNo: med.batchNo || '',
        },
      ];
    });
    setSelectedMedId('');
    setMedSearch('');
    setMedQty('1');
  };

  const handleSendMedOrder = async (admissionId) => {
    if (medCart.length === 0) return;
    setMedSending(true);
    setMedNotice('');
    try {
      await api.post(`/ip/admissions/${admissionId}/medicine-requests`, {
        items: medCart,
        notes: medNote,
      });
      setMedCart([]);
      setMedNote('');
      setMedNotice('Medicine request sent to Pharmacy.');
      await loadAdmissionMedRequests(admissionId);
    } catch (err) {
      setMedNotice(err.response?.data?.message || 'Failed to send medicine request.');
    } finally {
      setMedSending(false);
    }
  };

  const getFloorDutyNursesForRoom = (roomId) => {
    const r = rooms.find((rm) => String(rm.id) === String(roomId));
    if (!r) return { label: '', nurses: [] };
    const matched = floorAllocations.filter(
      (f) => f.stationKey === r.floorNumber || f.stationKey === r.wardType
    );
    return { label: r.floorNumber || r.wardType, nurses: matched };
  };

  const availableRoomsForFloor = (floorName) =>
    rooms.filter((r) => r.bedStatus === 'Available' && r.floorNumber === floorName);

  const availableDayNurses = nurses.filter((n) => n.isDayAvailable);
  const availableNightNurses = nurses.filter((n) => n.isNightAvailable);

  const openAdmitModal = (preselectedRoom = null) => {
    setAdmitError('');
    const defaultFloor = preselectedRoom
      ? preselectedRoom.floorNumber
      : FLOORS.find((fl) => availableRoomsForFloor(fl).length > 0) || FLOORS[0];
    const filteredRooms = availableRoomsForFloor(defaultFloor);
    setAdmitForm({
      patientId: patients[0]?.id || '',
      roomType: defaultFloor,
      roomId: preselectedRoom ? preselectedRoom.id : filteredRooms[0]?.id || '',
      doctorId: doctors[0]?.id || '',
      dayNurseId: '',
      nightNurseId: '',
    });
    setShowAdmit(true);
  };

  const handleRoomCardClick = (room) => {
    if (room.bedStatus === 'Occupied') {
      setSelectedRoomId(room.id);
    } else if (room.bedStatus === 'Available' && ['Admin', 'Manager', 'Reception'].includes(user.role)) {
      openAdmitModal(room);
    }
  };

  const handleRoomTypeChange = (newFloor) => {
    const filtered = availableRoomsForFloor(newFloor);
    setAdmitForm((f) => ({
      ...f,
      roomType: newFloor,
      roomId: filtered[0]?.id || '',
    }));
  };

  const handleAdmit = async (e) => {
    e.preventDefault();
    setAdmitError('');
    try {
      await api.post('/ip/admissions', {
        patientId: Number(admitForm.patientId),
        roomId: Number(admitForm.roomId),
        doctorId: Number(admitForm.doctorId),
        dayNurseId: admitForm.dayNurseId ? Number(admitForm.dayNurseId) : null,
        nightNurseId: admitForm.nightNurseId ? Number(admitForm.nightNurseId) : null,
      });
      setShowAdmit(false);
      loadData();
    } catch (err) {
      setAdmitError(err.response?.data?.message || 'Failed to admit patient.');
    }
  };

  const handleAddNursingLog = async (e) => {
    e.preventDefault();
    await api.post(`/ip/admissions/${logTarget.id}/nursing-notes`, logForm);
    setLogTarget(null);
    setLogForm({ vitals: '', medicineGivenNote: '', notes: '' });
    loadData();
  };

  const handleSaveNotes = async (e) => {
    e.preventDefault();
    await api.put(`/ip/admissions/${editAdmission.id}/notes`, notesForm);
    setEditAdmission(null);
    loadData();
  };

  const handleReassignNurses = async (e) => {
    e.preventDefault();
    setReassignError('');
    try {
      await api.put(`/ip/admissions/${reassignAdmission.id}/nurses`, {
        dayNurseId: reassignForm.dayNurseId ? Number(reassignForm.dayNurseId) : null,
        nightNurseId: reassignForm.nightNurseId ? Number(reassignForm.nightNurseId) : null,
      });
      setReassignAdmission(null);
      loadData();
    } catch (err) {
      setReassignError(err.response?.data?.message || 'Failed to reassign nurses.');
    }
  };

  const openDischargeModal = (admission) => {
    const days = getStayDays(admission.admissionDate);
    const roomRent = days * Number(admission.dailyCharge || 0);
    setDischargeError('');
    setDischargeTarget(admission);
    setDischargeForm({
      doctorVisitsCount: admission.doctorVisitsCount || 1,
      medicinesGiven: admission.medicinesGiven || '',
      totalAmountPaid: roomRent,
      paymentMode: 'Cash',
      paymentConfirmed: false,
    });
  };

  const handleConfirmDischarge = async (e) => {
    e.preventDefault();
    if (!dischargeForm.paymentConfirmed) return;
    setDischargeError('');
    try {
      await api.post(`/ip-admissions/${dischargeTarget.id}/discharge`, {
        doctorVisitsCount: Number(dischargeForm.doctorVisitsCount) || 1,
        medicinesGiven: dischargeForm.medicinesGiven,
        totalAmountPaid: Number(dischargeForm.totalAmountPaid) || 0,
        paymentMode: dischargeForm.paymentMode,
        paymentConfirmed: dischargeForm.paymentConfirmed,
      });
      setDischargeTarget(null);
      setSelectedRoomId(null);
      loadData();
    } catch (err) {
      setDischargeError(err.response?.data?.message || 'Failed to discharge patient.');
    }
  };

  const filteredModalRooms = availableRoomsForFloor(admitForm.roomType);
  const selectedRoom = rooms.find((r) => r.id === selectedRoomId) || null;
  const selectedRoomAdmissions = selectedRoomId
    ? admissions.filter((a) => a.roomId === selectedRoomId)
    : [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#1E293B]">In-Patient &amp; Room Management</h1>
          <p className="text-sm text-slate-500">
            Room allocations, Day &amp; Night Shift nurse assignments, and live availability
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-xl bg-white border border-slate-200/80 p-1">
            <button
              onClick={() => setActiveTab('ward')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                activeTab === 'ward' ? 'bg-[var(--hms-primary-soft)] text-[var(--hms-primary)]' : 'text-slate-600'
              }`}
            >
              Ward &amp; Rooms
            </button>
            <button
              onClick={() => setActiveTab('nurses')}
              className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                activeTab === 'nurses' ? 'bg-[var(--hms-primary-soft)] text-[var(--hms-primary)]' : 'text-slate-600'
              }`}
            >
              <Users className="w-3.5 h-3.5" /> Nurse Availability
            </button>
          </div>

          {['Admin', 'Manager', 'Reception'].includes(user.role) && (
            <button
              onClick={() => openAdmitModal(null)}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl btn-gold text-sm cursor-pointer"
            >
              <Plus className="w-4 h-4" /> Admit Patient
            </button>
          )}
        </div>
      </div>

      {loading && rooms.length === 0 ? (
        <SkeletonCards count={8} />
      ) : activeTab === 'ward' ? (
        <>
          {/* Floor-Grouped Room Grid */}
          <div className="space-y-5">
            {visibleFloors.map((floor) => {
              const floorRooms = rooms.filter((r) => r.floorNumber === floor);
              if (floorRooms.length === 0) return null;
              return (
                <div key={floor} className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <h2 className="text-sm font-bold text-[#0F172A]">{floor}</h2>
                    <span className="text-xs font-semibold text-[#64748B]">
                      {floorRooms.filter((r) => r.bedStatus === 'Available').length} / {floorRooms.length} Available
                    </span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3">
                    {floorRooms.map((r) => {
                      const isSelected = selectedRoomId === r.id;
                      const isClickable =
                        r.bedStatus === 'Occupied' ||
                        (r.bedStatus === 'Available' && ['Admin', 'Manager', 'Reception'].includes(user.role));
                      return (
                        <button
                          key={r.id}
                          type="button"
                          onClick={() => handleRoomCardClick(r)}
                          className={`text-left p-4 rounded-2xl border transition-all duration-200 ${
                            isClickable ? 'cursor-pointer hover:-translate-y-0.5 hover:shadow-md hover:shadow-slate-200/60' : 'cursor-default'
                          } ${
                            isSelected
                              ? 'bg-[var(--hms-primary-soft)] border-[var(--hms-primary)] ring-2 ring-[var(--hms-primary-border)] shadow-sm'
                              : r.bedStatus === 'Available'
                              ? 'bg-white border-emerald-200 hover:border-emerald-400'
                              : 'bg-[var(--hms-primary-soft)] border-[var(--hms-primary-border)] hover:border-[var(--hms-primary)]'
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-bold text-base text-[#0F172A] tabular-nums">Room {r.roomNumber}</span>
                            <BedDouble className="w-4 h-4 text-[var(--hms-primary)]" />
                          </div>
                          <div className="text-xs text-[#64748B] mt-0.5">{r.floorNumber}</div>
                          <div className="mt-2.5 flex items-center justify-between text-xs font-semibold">
                            <span
                              className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-bold border ${
                                r.bedStatus === 'Available'
                                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                  : 'bg-rose-50 text-rose-700 border-rose-200'
                              }`}
                            >
                              <span
                                className={`w-1.5 h-1.5 rounded-full ${
                                  r.bedStatus === 'Available' ? 'bg-emerald-500' : 'bg-rose-500'
                                }`}
                              />
                              {r.bedStatus}
                            </span>
                            <span className="text-[#64748B] tabular-nums">₹{r.dailyCharge}/d</span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Inline Selected Room Patient Details OR Full Floor Nursing Chart for Nurses */}
          {(selectedRoom || (user.role === 'Nurse' && admissions.length > 0)) && (
            <div className="space-y-3 pt-2">
              {selectedRoom ? (
                <div className="flex items-center justify-between bg-[var(--hms-primary-soft)]/60 px-4 py-2.5 rounded-xl border border-slate-200">
                  <div className="text-sm font-bold text-[#1E293B]">
                    Room {selectedRoom.roomNumber} ({selectedRoom.floorNumber}) •{' '}
                    <span className="text-[var(--hms-primary)]">{selectedRoom.wardType}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedRoomId(null)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white text-slate-600 hover:text-slate-900 text-xs font-bold border border-slate-200/80 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" /> Close
                  </button>
                </div>
              ) : (
                <div className="flex items-center justify-between bg-[var(--hms-primary-soft)]/60 px-4 py-2.5 rounded-xl border border-slate-200">
                  <div className="text-sm font-bold text-[#1E293B]">
                    Floor Nursing Chart — Active Admitted Patients ({admissions.length})
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {(selectedRoom ? selectedRoomAdmissions : admissions).map((a) => {
                  const days = getStayDays(a.admissionDate);
                  return (
                    <div key={a.id} className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="px-2.5 py-0.5 rounded-lg bg-[var(--hms-primary-soft)] text-[var(--hms-primary-text)] font-bold text-xs">
                              Room {a.roomNumber} ({a.floorNumber}) • {a.wardType}
                            </span>
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-[var(--hms-primary-soft)] text-[var(--hms-primary)] font-bold text-xs">
                              <CalendarClock className="w-3 h-3" />
                              Admitted: {formatAdmittedDateTime(a.admissionDate)} • {days === 1 ? 'Day 1' : `${days} Days`}
                            </span>
                          </div>
                          <h3 className="text-lg font-bold text-[#1E293B] mt-1.5">
                            {a.patientName} {a.patientAge ? `• ${a.patientAge}y` : ''} {a.patientCode ? `(${a.patientCode})` : ''}
                          </h3>
                          <p className="text-xs text-slate-500">
                            Attending Doctor:{' '}
                            <strong className="text-[var(--hms-primary)]">
                              {a.doctorName} {a.doctorQualification || ''}
                            </strong>
                          </p>
                        </div>
                        <div className="flex gap-1.5 shrink-0">
                          {(user.role === 'Admin' || user.role === 'Manager') && (
                            <button
                              onClick={() => {
                                setReassignError('');
                                setReassignAdmission(a);
                                setReassignForm({
                                  dayNurseId: a.dayNurseId ? String(a.dayNurseId) : '',
                                  nightNurseId: a.nightNurseId ? String(a.nightNurseId) : '',
                                });
                              }}
                              className="p-2 rounded-xl bg-[var(--hms-primary-soft)] text-[var(--hms-primary-text)] hover:opacity-80 cursor-pointer"
                              title="Reassign Day/Night Nurses"
                            >
                              <UserCheck className="w-4 h-4" />
                            </button>
                          )}
                          <button
                            onClick={() => {
                              setEditAdmission(a);
                              setNotesForm({
                                diagnosis: a.diagnosis || '',
                                vitalsSummary: a.vitalsSummary || '',
                                nursingNotes: a.nursingNotes || '',
                              });
                            }}
                            className="p-2 rounded-xl bg-[var(--hms-primary-soft)] text-[var(--hms-primary)] hover:bg-[var(--hms-primary-tint)] cursor-pointer"
                            title="Update Vitals & Notes"
                          >
                            <ClipboardEdit className="w-4 h-4" />
                          </button>
                          {(user.role === 'Admin' || user.role === 'Manager') && (
                            <button
                              onClick={() => openDischargeModal(a)}
                              className="p-2 rounded-xl bg-rose-50 text-rose-600 hover:bg-rose-100 cursor-pointer"
                              title="Discharge & Payment Summary"
                            >
                              <LogOut className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </div>

                      {Array.isArray(a.floorAssignedNurses) && a.floorAssignedNurses.length > 0 && (
                        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                          <span className="font-bold text-[var(--hms-primary-text)]">Weekly Floor Team:</span>
                          {a.floorAssignedNurses.map((fn, idx) => (
                            <span
                              key={idx}
                              className="px-2 py-0.5 rounded-full bg-[var(--hms-primary-soft)] text-[var(--hms-primary-text)] border border-slate-200 font-semibold"
                            >
                              {fn.nurseName} ({fn.shiftType})
                            </span>
                          ))}
                        </div>
                      )}

                      <div className="bg-[var(--hms-primary-soft)] p-3.5 rounded-xl text-xs space-y-2 border border-slate-200">
                        <div>
                          <strong className="text-[var(--hms-primary-text)]">Admission Reason:</strong>{' '}
                          <span className="text-[#1E293B] font-semibold">
                            {a.reasonForAdmission || a.admissionReason || a.diagnosis || 'In-Patient Care'}
                          </span>
                        </div>
                        {(a.prescriptionNotes || a.nursingNotes) && (
                          <div className="p-2.5 rounded-lg bg-white border border-slate-200/80">
                            <div className="font-bold text-[var(--hms-primary-text)] text-[11px] uppercase mb-0.5">
                              Doctor&apos;s Prescribed Medicines &amp; Instructions
                            </div>
                            <div className="text-[#1E293B] whitespace-pre-line">
                              {a.prescriptionNotes || a.nursingNotes}
                            </div>
                          </div>
                        )}
                        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                          <div>
                            <strong className="text-slate-600">Latest Vitals:</strong> {a.vitalsSummary}
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              setLogTarget(a);
                              setLogForm({ vitals: '', medicineGivenNote: '', notes: '' });
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg btn-gold font-bold text-[11px] cursor-pointer"
                          >
                            <Plus className="w-3 h-3" /> Log Vitals / Medicine Given
                          </button>
                        </div>

                        {Array.isArray(a.nursingLogs) && a.nursingLogs.length > 0 && (
                          <div className="pt-2 border-t border-slate-200/70 space-y-1.5">
                            <div className="font-bold text-[11px] text-[var(--hms-primary-text)] uppercase">
                              Floor Nurse Daily Log ({a.nursingLogs.length})
                            </div>
                            <div className="max-h-32 overflow-y-auto space-y-1.5 pr-1">
                              {a.nursingLogs.map((log) => (
                                <div key={log.id} className="bg-white/90 p-2 rounded-lg border border-slate-200/80 text-[11px]">
                                  <div className="flex justify-between text-slate-500 font-semibold">
                                    <span>{log.nurseName}</span>
                                    <span>{formatAdmittedDateTime(log.loggedAt)}</span>
                                  </div>
                                  {log.vitals && <div><strong>Vitals:</strong> {log.vitals}</div>}
                                  {log.medicineGivenNote && <div><strong>Medicine Given:</strong> {log.medicineGivenNote}</div>}
                                  {log.notes && <div><strong>Note:</strong> {log.notes}</div>}
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </>
      ) : (
        /* Nurse Availability Status Panel */
        <div className="bg-white rounded-2xl border border-slate-200/80 overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-[var(--hms-primary-soft)]/70 text-[var(--hms-primary)] text-xs uppercase font-semibold">
              <tr>
                <th className="px-4 py-3">Nurse Name</th>
                <th className="px-4 py-3">Day Shift Status</th>
                <th className="px-4 py-3">Night Shift Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {nurses.map((n) => (
                <tr key={n.id}>
                  <td className="px-4 py-3 font-semibold text-[#1E293B]">
                    {n.fullName}{' '}
                    {n.staffCode && (
                      <span className="ml-1 px-1.5 py-0.5 rounded bg-[var(--hms-primary-soft)] text-[var(--hms-primary-text)] font-mono text-[11px] font-bold">
                        {n.staffCode}
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    {n.isOnLeave ? (
                      <div className="space-y-1">
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-100 text-amber-900 border border-amber-300">
                          <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                          On Leave
                        </span>
                        <div className="text-xs text-slate-600">On Leave Today</div>
                      </div>
                    ) : n.isDayAvailable ? (
                      <div className="inline-flex items-center gap-2">
                        <span className="relative flex h-2.5 w-2.5">
                          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#16A34A] opacity-75" />
                          <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-[#16A34A]" />
                        </span>
                        <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-[#16A34A] text-white">
                          Available
                        </span>
                      </div>
                    ) : (
                      <div className="space-y-1">
                        <div className="inline-flex items-center gap-2">
                          <span className="relative flex h-2.5 w-2.5">
                            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#DC2626] opacity-75" />
                            <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-[#DC2626]" />
                          </span>
                          <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-[#DC2626] text-white">
                            Not Available
                          </span>
                        </div>
                        <div className="text-xs text-slate-600">
                          {n.daySubLabel || n.dayAssignment?.label || `Room ${n.dayAssignment?.roomNumber} • ${n.dayAssignment?.patientName} (Day Shift)`}
                        </div>
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    {n.isOnLeave ? (
                      <div className="space-y-1">
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-100 text-amber-900 border border-amber-300">
                          <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                          On Leave
                        </span>
                        <div className="text-xs text-slate-600">On Leave Today</div>
                      </div>
                    ) : n.isNightAvailable ? (
                      <div className="inline-flex items-center gap-2">
                        <span className="relative flex h-2.5 w-2.5">
                          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#16A34A] opacity-75" />
                          <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-[#16A34A]" />
                        </span>
                        <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-[#16A34A] text-white">
                          Available
                        </span>
                      </div>
                    ) : (
                      <div className="space-y-1">
                        <div className="inline-flex items-center gap-2">
                          <span className="relative flex h-2.5 w-2.5">
                            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#DC2626] opacity-75" />
                            <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-[#DC2626]" />
                          </span>
                          <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-[#DC2626] text-white">
                            Not Available
                          </span>
                        </div>
                        <div className="text-xs text-slate-600">
                          {n.nightSubLabel || n.nightAssignment?.label || `Room ${n.nightAssignment?.roomNumber} • ${n.nightAssignment?.patientName} (Night Shift)`}
                        </div>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Clean Admit In-Patient Drawer */}
      {showAdmit && (
        <Drawer maxWidth="max-w-lg">
          <form onSubmit={handleAdmit} className="space-y-3.5">
            <h2 className="text-lg font-bold text-[#1E293B]">Admit In-Patient</h2>
            {admitError && (
              <div className="p-2.5 rounded-xl bg-rose-50 text-rose-700 text-xs border border-rose-200">{admitError}</div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-500 mb-1">Patient Name</label>
              <select
                required
                value={admitForm.patientId}
                onChange={(e) => setAdmitForm({ ...admitForm, patientId: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              >
                {patients.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.fullName} {p.patientCode ? `(${p.patientCode})` : `(${p.phone})`}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1">Floor</label>
                <select
                  required
                  value={admitForm.roomType}
                  onChange={(e) => handleRoomTypeChange(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[var(--hms-primary-border)] text-sm"
                >
                  {FLOORS.map((fl) => (
                    <option key={fl} value={fl}>{fl}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1">Room Number</label>
                <select
                  required
                  value={admitForm.roomId}
                  onChange={(e) => setAdmitForm({ ...admitForm, roomId: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                >
                  {filteredModalRooms.length === 0 ? (
                    <option value="">No available rooms</option>
                  ) : (
                    filteredModalRooms.map((r) => (
                      <option key={r.id} value={r.id}>
                        Room {r.roomNumber} ({r.floorNumber})
                      </option>
                    ))
                  )}
                </select>
              </div>
            </div>

            {admitForm.roomId && (() => {
              const info = getFloorDutyNursesForRoom(admitForm.roomId);
              return (
                <div className="px-3.5 py-2.5 rounded-xl bg-[var(--hms-primary-soft)] border border-slate-200 text-xs text-[var(--hms-primary-text)] font-semibold">
                  {info.nurses.length > 0
                    ? `Handled by ${info.label} Duty Nurses: ${info.nurses.map((n) => n.staffName).join(', ')}`
                    : `No weekly Duty Roster nurses assigned yet for ${info.label}.`}
                </div>
              );
            })()}

            <div>
              <label className="block text-xs font-semibold text-slate-500 mb-1">Attending Doctor</label>
              <select
                required
                value={admitForm.doctorId}
                onChange={(e) => setAdmitForm({ ...admitForm, doctorId: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              >
                {doctors.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.qualification ? `${d.fullName} ${d.qualification}` : d.fullName}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowAdmit(false)} className="px-4 py-2 rounded-xl text-sm text-slate-600 cursor-pointer">
                Cancel
              </button>
              <button
                type="submit"
                disabled={!admitForm.roomId}
                className="px-4 py-2 rounded-xl btn-gold font-bold text-sm cursor-pointer disabled:opacity-50"
              >
                Admit Patient
              </button>
            </div>
          </form>
        </Drawer>
      )}

      {/* Reassign Day / Night Nurses Modal */}
      {reassignAdmission && (
        <Modal maxWidth="max-w-lg">
          <form onSubmit={handleReassignNurses} className="space-y-4">
            <h2 className="text-lg font-bold text-[#1E293B]">
              Reassign Nurses — {reassignAdmission.patientName}
            </h2>
            {reassignError && (
              <div className="p-2.5 rounded-xl bg-rose-50 text-rose-700 text-xs border border-rose-200">{reassignError}</div>
            )}
            <div>
              <label className="block text-xs font-semibold text-slate-500 mb-1">Day Shift Nurse</label>
              <select
                value={reassignForm.dayNurseId}
                onChange={(e) => setReassignForm({ ...reassignForm, dayNurseId: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              >
                <option value="">-- Unassigned --</option>
                {nurses
                  .filter((n) => n.isDayAvailable || n.id === reassignAdmission.dayNurseId)
                  .map((n) => (
                    <option key={n.id} value={n.id}>
                      {n.fullName} ({n.staffCode})
                    </option>
                  ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-500 mb-1">Night Shift Nurse</label>
              <select
                value={reassignForm.nightNurseId}
                onChange={(e) => setReassignForm({ ...reassignForm, nightNurseId: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              >
                <option value="">-- Unassigned --</option>
                {nurses
                  .filter((n) => n.isNightAvailable || n.id === reassignAdmission.nightNurseId)
                  .map((n) => (
                    <option key={n.id} value={n.id}>
                      {n.fullName} ({n.staffCode})
                    </option>
                  ))}
              </select>
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setReassignAdmission(null)} className="px-4 py-2 rounded-xl text-sm text-slate-600 cursor-pointer">
                Cancel
              </button>
              <button type="submit" className="px-4 py-2 rounded-xl bg-[var(--hms-primary)] text-white font-bold text-sm cursor-pointer">
                Save Assignment
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* Admitted Patient Care & Room Details Drawer (When clicking an Occupied room card) */}
      {selectedRoom && (
        <Drawer maxWidth="max-w-xl">
          <div className="space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200/80 pb-3">
              <div>
                <h2 className="text-lg font-bold text-[#1E293B]">
                  Room {selectedRoom.roomNumber} ({selectedRoom.floorNumber})
                </h2>
                <p className="text-xs text-slate-500">
                  {selectedRoom.wardType} • ₹{selectedRoom.dailyCharge}/day
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedRoomId(null)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer"
              >
                <X className="w-3.5 h-3.5" /> Close
              </button>
            </div>

            {selectedRoomAdmissions.length === 0 ? (
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/80 text-sm text-slate-500 text-center">
                No active admission record found for this room.
              </div>
            ) : (
              <div className="space-y-4">
                {selectedRoomAdmissions.map((a) => {
                  const days = getStayDays(a.admissionDate);
                  return (
                    <div key={a.id} className="rounded-xl p-4 bg-slate-50 border border-slate-200 space-y-3">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="text-base font-bold text-[#1E293B]">
                              {a.patientName} {a.patientAge ? `• ${a.patientAge}y` : ''}
                            </h3>
                            {a.patientCode && (
                              <span className="px-2 py-0.5 rounded bg-[var(--hms-primary-soft)] text-[var(--hms-primary)] font-mono text-xs font-bold">
                                {a.patientCode}
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-slate-600 mt-0.5">
                            Attending Doctor:{' '}
                            <strong className="text-[var(--hms-primary)]">
                              {a.doctorName} {a.doctorQualification || ''}
                            </strong>
                          </p>
                        </div>
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-50 text-amber-800 border border-amber-200 font-bold text-xs tabular-nums">
                          <CalendarClock className="w-3.5 h-3.5" />
                          {formatAdmittedDateTime(a.admissionDate)} • {days === 1 ? 'Day 1' : `${days} Days`}
                        </span>
                      </div>

                      {Array.isArray(a.floorAssignedNurses) && a.floorAssignedNurses.length > 0 && (
                        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                          <span className="font-bold text-[var(--hms-primary-text)]">Floor Duty Nurses:</span>
                          {a.floorAssignedNurses.map((fn, idx) => (
                            <span
                              key={idx}
                              className="px-2 py-0.5 rounded-full bg-white text-[var(--hms-primary-text)] border border-slate-200 font-semibold"
                            >
                              {fn.nurseName} ({fn.shiftType})
                            </span>
                          ))}
                        </div>
                      )}

                      <div className="bg-white p-3 rounded-xl text-xs space-y-1.5 border border-slate-200/80">
                        <div>
                          <strong className="text-[var(--hms-primary-text)]">Admission Reason:</strong>{' '}
                          {a.reasonForAdmission || a.admissionReason || a.diagnosis || 'In-Patient Care'}
                        </div>
                        {(a.prescriptionNotes || a.nursingNotes) && (
                          <div>
                            <strong className="text-[var(--hms-primary-text)]">Doctor&apos;s Prescribed Medicines:</strong>{' '}
                            {a.prescriptionNotes || a.nursingNotes}
                          </div>
                        )}
                        <div>
                          <strong className="text-slate-600">Latest Vitals:</strong> {a.vitalsSummary}
                        </div>
                      </div>

                      <div className="flex flex-wrap justify-end gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedRoomId(null);
                            setLogTarget(a);
                            setLogForm({ vitals: '', medicineGivenNote: '', notes: '' });
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[var(--hms-primary-soft)] hover:bg-[var(--hms-primary-tint)] text-[var(--hms-primary-text)] font-bold text-xs cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" /> Add Nursing Note / Vitals
                        </button>
                        {['Admin', 'Manager', 'Reception'].includes(user.role) && (
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedRoomId(null);
                              openDischargeModal(a);
                            }}
                            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold text-xs border border-rose-200 cursor-pointer"
                          >
                            <LogOut className="w-3.5 h-3.5" /> Discharge &amp; Bill
                          </button>
                        )}
                      </div>

                      {/* Request Medicines from Pharmacy (Floor Nurse / Admin / Manager -> Pharmacy POS) */}
                      <div className="mt-3 pt-3 border-t border-slate-200 space-y-2.5">
                        <div className="flex items-center justify-between">
                          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0F172A]">
                            <Pill className="w-3.5 h-3.5 text-[var(--hms-primary)]" />
                            Add Admission Medicines / Send to Pharmacy
                          </span>
                          {medNotice && (
                            <span className="text-[11px] font-semibold text-[#10B981]">{medNotice}</span>
                          )}
                        </div>

                        {user.role === 'Doctor' ? (
                          <div className="p-2.5 rounded-lg bg-slate-100 text-xs font-medium text-slate-600">
                            Admission medicine orders are managed by the Floor Nurse.
                          </div>
                        ) : (
                        <>
                        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                          <div className="sm:col-span-6 relative">
                            <input
                              type="text"
                              value={medSearch}
                              onChange={(e) => {
                                setMedSearch(e.target.value);
                                setSelectedMedId('');
                              }}
                              placeholder="Search medicine..."
                              className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs"
                            />
                            {medSearch.trim() && !selectedMedId && (
                              <div className="absolute left-0 right-0 top-full mt-1 z-30 max-h-36 overflow-y-auto bg-white border border-slate-200 rounded-lg shadow-lg divide-y divide-slate-100">
                                {medicines
                                  .filter((m) =>
                                    m.name.toLowerCase().includes(medSearch.trim().toLowerCase())
                                  )
                                  .slice(0, 8)
                                  .map((m) => (
                                    <button
                                      key={m.id}
                                      type="button"
                                      onClick={() => {
                                        setSelectedMedId(String(m.id));
                                        setMedSearch(m.name);
                                      }}
                                      className="w-full px-2.5 py-1.5 text-left text-xs hover:bg-[var(--hms-primary-soft)] flex items-center justify-between cursor-pointer"
                                    >
                                      <span className="font-semibold text-[#0F172A] truncate">{m.name}</span>
                                      <span className="text-[10px] text-slate-500 shrink-0 ml-2">
                                        Stock: {m.stockQuantity}
                                      </span>
                                    </button>
                                  ))}
                              </div>
                            )}
                          </div>

                          <div className="sm:col-span-3">
                            <input
                              type="text"
                              inputMode="numeric"
                              pattern="[0-9]*"
                              value={medQty}
                              onChange={(e) => setMedQty(e.target.value.replace(/\D/g, ''))}
                              onBlur={() => {
                                if (!medQty || Number(medQty) < 1) setMedQty('1');
                              }}
                              placeholder="Qty"
                              className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs text-center tabular-nums"
                            />
                          </div>

                          <div className="sm:col-span-3">
                            <button
                              type="button"
                              onClick={handleAddMedToOrder}
                              disabled={!selectedMedId}
                              className="w-full px-2.5 py-1.5 rounded-lg bg-[var(--hms-primary-soft)] hover:bg-[var(--hms-primary-tint)] disabled:opacity-50 text-[var(--hms-primary)] font-bold text-xs border border-[var(--hms-primary-border)] cursor-pointer"
                            >
                              + Add
                            </button>
                          </div>
                        </div>

                        {medCart.length > 0 && (
                          <div className="bg-white rounded-xl border border-slate-200 p-2.5 space-y-2">
                            <div className="space-y-1">
                              {medCart.map((item) => (
                                <div
                                  key={item.medicineId}
                                  className="flex items-center justify-between text-xs py-1 border-b border-slate-100 last:border-b-0"
                                >
                                  <span className="font-semibold text-[#0F172A]">
                                    {item.medicineName} <span className="text-[var(--hms-primary)]">× {item.quantity}</span>
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setMedCart((prev) => prev.filter((x) => x.medicineId !== item.medicineId))
                                    }
                                    className="text-slate-400 hover:text-rose-600 cursor-pointer"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              ))}
                            </div>
                            <div className="flex flex-wrap items-center gap-2">
                              <input
                                type="text"
                                value={medNote}
                                onChange={(e) => setMedNote(e.target.value)}
                                placeholder="Optional note (e.g., Morning dose)"
                                className="flex-1 min-w-[160px] px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs"
                              />
                              <button
                                type="button"
                                disabled={medSending}
                                onClick={() => handleSendMedOrder(a.id)}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--hms-primary)] hover:bg-[var(--hms-primary-hover)] text-white text-xs font-bold cursor-pointer"
                              >
                                <Send className="w-3 h-3" />
                                {medSending ? 'Sending...' : 'Send Order to Pharmacy'}
                              </button>
                            </div>
                          </div>
                        )}
                        </>
                        )}

                        {/* Recent Medicine Requests Status List */}
                        {Array.isArray(ipMedRequests[a.id]) && ipMedRequests[a.id].length > 0 && (
                          <div className="space-y-1.5 pt-1">
                            <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wide">
                              Recent Pharmacy Requests
                            </div>
                            {ipMedRequests[a.id].slice(0, 4).map((req) => {
                              let items = [];
                              try {
                                items = JSON.parse(req.itemsJson || '[]');
                              } catch {
                                items = [];
                              }
                              const isDispensed = req.status === 'Dispensed';
                              return (
                                <div
                                  key={req.id}
                                  className="bg-white rounded-lg border border-slate-200 px-2.5 py-2 flex items-start justify-between gap-2 text-xs"
                                >
                                  <div className="min-w-0">
                                    <div className="font-semibold text-[#0F172A] truncate">
                                      {items.map((it) => `${it.medicineName} ×${it.quantity}`).join(', ')}
                                    </div>
                                    <div className="text-[10px] text-slate-500">
                                      By {req.requestedByNurseName}
                                      {req.notes ? ` • ${req.notes}` : ''}
                                    </div>
                                  </div>
                                  <span
                                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                                      isDispensed
                                        ? 'bg-emerald-50 text-[#10B981] border border-emerald-200'
                                        : 'bg-amber-50 text-[#F97316] border border-amber-200'
                                    }`}
                                  >
                                    {req.status}
                                  </span>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </Drawer>
      )}

      {/* Floor Nurse Daily Log & Medicine Administration Drawer */}
      {logTarget && (
        <Drawer maxWidth="max-w-lg">
          <form onSubmit={handleAddNursingLog} className="space-y-3.5">
            <h2 className="text-lg font-bold text-[#1E293B]">
              Log Vitals &amp; Medicine Given — {logTarget.patientName}
            </h2>
            <div>
              <label className="block text-xs font-semibold text-slate-500 mb-1">Vitals (BP, Temp, Pulse, SpO2)</label>
              <input
                placeholder="e.g. BP: 120/80 | Temp: 98.6F | SpO2: 99%"
                value={logForm.vitals}
                onChange={(e) => setLogForm({ ...logForm, vitals: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-500 mb-1">Medicines Given</label>
              <input
                placeholder="e.g. Paracetamol 500mg IV, DNS 500ml started"
                value={logForm.medicineGivenNote}
                onChange={(e) => setLogForm({ ...logForm, medicineGivenNote: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-500 mb-1">Nursing Notes</label>
              <textarea
                rows={2}
                placeholder="Patient condition, observations..."
                value={logForm.notes}
                onChange={(e) => setLogForm({ ...logForm, notes: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
            </div>
            <div className="flex justify-end gap-2 pt-1">
              <button type="button" onClick={() => setLogTarget(null)} className="px-4 py-2 rounded-xl text-sm text-slate-600 cursor-pointer">
                Cancel
              </button>
              <button type="submit" className="px-4 py-2 rounded-xl bg-[var(--hms-primary)] text-white font-bold text-sm cursor-pointer">
                Save Nursing Log
              </button>
            </div>
          </form>
        </Drawer>
      )}

      {/* Vitals & Notes Modal */}
      {editAdmission && (
        <Modal maxWidth="max-w-lg">
          <form onSubmit={handleSaveNotes} className="space-y-4">
            <h2 className="text-lg font-bold text-[#1E293B]">Update Vitals &amp; Notes — {editAdmission.patientName}</h2>
            <input placeholder="Diagnosis" value={notesForm.diagnosis} onChange={(e) => setNotesForm({ ...notesForm, diagnosis: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm" />
            <input placeholder="Vitals (e.g. BP: 120/80 | Temp: 98.6F | SpO2: 99%)" value={notesForm.vitalsSummary} onChange={(e) => setNotesForm({ ...notesForm, vitalsSummary: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm" />
            <textarea placeholder="Nursing / Progress Notes" value={notesForm.nursingNotes} onChange={(e) => setNotesForm({ ...notesForm, nursingNotes: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm" rows={3} />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setEditAdmission(null)} className="px-4 py-2 rounded-xl text-sm text-slate-600 cursor-pointer">Cancel</button>
              <button type="submit" className="px-4 py-2 rounded-xl bg-[var(--hms-primary)] text-white font-bold text-sm cursor-pointer">Save</button>
            </div>
          </form>
        </Modal>
      )}

      {/* Compact Single-Screen Discharge & Payment Summary Modal */}
      {dischargeTarget && (
        <DischargeModal
          admission={dischargeTarget}
          onClose={() => setDischargeTarget(null)}
          onDischarged={() => {
            setSelectedRoomId(null);
            loadData();
          }}
        />
      )}
    </div>
  );
}
