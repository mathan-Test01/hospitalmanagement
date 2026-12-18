import { useEffect, useRef, useState } from 'react';
import {
  Sun,
  Moon,
  Copy,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  Stethoscope,
  Building2,
  ClipboardList,
  Pill,
  RefreshCw,
  Trash2,
  Plus,
  Search,
  X,
  ArrowRightLeft,
} from 'lucide-react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { SkeletonCards } from '../components/SkeletonLoader';
import { Toast } from '../components/Toast';

const FLOOR_STATIONS = [
  { key: 'General Ward', subtitle: 'In-Patient General Ward' },
  { key: '1st Floor', subtitle: '1st Floor Care Unit' },
  { key: '2nd Floor', subtitle: '2nd Floor Care Unit' },
  { key: 'ICU', subtitle: 'Intensive Care Unit' },
];

const getMondayISO = (dateObj = new Date()) => {
  const d = new Date(dateObj);
  const day = d.getDay();
  const diff = d.getDate() - day + (day === 0 ? -6 : 1);
  d.setDate(diff);
  return d.toLocaleDateString('en-CA');
};

const addDaysISO = (iso, days) => {
  const d = new Date(`${iso}T00:00:00`);
  d.setDate(d.getDate() + days);
  return d.toLocaleDateString('en-CA');
};

const formatWeekRange = (startIso, endIso) => {
  if (!startIso || !endIso) return '';
  const s = new Date(`${startIso.slice(0, 10)}T00:00:00`);
  const e = new Date(`${endIso.slice(0, 10)}T00:00:00`);
  const sStr = s.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' });
  const eStr = e.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
  return `${sStr} – ${eStr}`;
};

const getInitials = (name = '') => {
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'N';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
};

export default function RosterPage() {
  const { user } = useAuth();
  const canEdit = user.role === 'Admin' || user.role === 'Manager';

  const [weekStart, setWeekStart] = useState(getMondayISO());
  const [data, setData] = useState({
    weekStartDate: '',
    weekEndDate: '',
    allocations: [],
    allNurses: [],
    freeNurses: [],
    doctors: [],
  });
  const [loading, setLoading] = useState(true);
  const [activeStation, setActiveStation] = useState('DoctorOP');
  const [standbyExpanded, setStandbyExpanded] = useState(true);
  const [toast, setToast] = useState('');
  const [error, setError] = useState('');

  // Drag-and-drop state
  const [draggedNurseId, setDraggedNurseId] = useState(null);
  const [dragOverRowKey, setDragOverRowKey] = useState(null);

  // Chip Popover state: { alloc, rowStation }
  const [popover, setPopover] = useState(null);
  const [popoverMode, setPopoverMode] = useState('menu'); // menu | leave | move
  const popoverRef = useRef(null);

  // Right-side Slide-Over Drawer state: { stationType, stationKey, stationLabel, subtitle, maxSlots }
  const [drawerStation, setDrawerStation] = useState(null);
  const [drawerSearch, setDrawerSearch] = useState('');
  const [drawerShift, setDrawerShift] = useState('Day');

  // Right-side Slide-Over Drawer for assigning a specific Available Nurse to any station
  const [assignNurseDrawer, setAssignNurseDrawer] = useState(null);
  const [availableSearch, setAvailableSearch] = useState('');

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3500);
  };

  const loadAllocations = async (ws = weekStart) => {
    setError('');
    try {
      const res = await api.get(`/roster/allocations?weekStart=${ws}`);
      setData(res.data);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load weekly duty roster.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAllocations(weekStart);
  }, [weekStart]);

  useEffect(() => {
    const handleOutside = (e) => {
      if (popoverRef.current && !popoverRef.current.contains(e.target)) {
        setPopover(null);
        setPopoverMode('menu');
      }
    };
    if (popover) document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [popover]);

  const handleCopyPrevious = async () => {
    setError('');
    try {
      const res = await api.post(`/roster/allocations/copy-previous?weekStart=${weekStart}`);
      await loadAllocations(weekStart);
      showToast(res.data.message || 'Copied previous week roster.');
    } catch (err) {
      setError(err.response?.data?.message || 'No assignments in previous week.');
    }
  };

  const getStationAllocations = (stationType, stationKey) =>
    data.allocations
      .filter((a) => a.stationType === stationType && a.stationKey === String(stationKey))
      .sort((a, b) => a.slotNumber - b.slotNumber);

  const findNextOpenSlot = (stationType, stationKey, maxSlots) => {
    const existing = getStationAllocations(stationType, stationKey);
    for (let s = 1; s <= maxSlots; s += 1) {
      if (!existing.some((a) => a.slotNumber === s)) return s;
    }
    return null;
  };

  const assignNurseToStation = async (station, nurseUserId, shiftType = 'Day') => {
    if (!canEdit || !nurseUserId) return;
    const nextSlot = findNextOpenSlot(station.stationType, station.stationKey, station.maxSlots);
    if (!nextSlot) {
      setError(`All ${station.maxSlots} slots are already filled for ${station.stationLabel}.`);
      return;
    }
    setError('');
    await api.post('/roster/allocations', {
      weekStartDate: weekStart,
      stationType: station.stationType,
      stationKey: String(station.stationKey),
      stationLabel: station.stationLabel,
      slotNumber: nextSlot,
      userId: Number(nurseUserId),
      shiftType,
    });
    await loadAllocations(weekStart);
    showToast(`Assigned to ${station.stationLabel}.`);
  };

  const handleDropOnStation = async (e, station) => {
    e.preventDefault();
    setDragOverRowKey(null);
    const nurseId = e.dataTransfer.getData('text/plain') || draggedNurseId;
    setDraggedNurseId(null);
    if (!nurseId) return;
    await assignNurseToStation(station, nurseId, 'Day');
  };

  const handleSwitchShift = async (alloc) => {
    const nextShift = alloc.shiftType === 'Day' ? 'Night' : 'Day';
    await api.post('/roster/allocations', {
      weekStartDate: weekStart,
      stationType: alloc.stationType,
      stationKey: String(alloc.stationKey),
      stationLabel: alloc.stationLabel,
      slotNumber: alloc.slotNumber,
      userId: alloc.userId,
      shiftType: nextShift,
    });
    setPopover(null);
    setPopoverMode('menu');
    await loadAllocations(weekStart);
    showToast(`${alloc.staffName} switched to ${nextShift} Shift.`);
  };

  const handleLeaveReassign = async (alloc, replacementUserId) => {
    if (!replacementUserId) return;
    const leaveDate = new Date().toLocaleDateString('en-CA');
    const res = await api.post(`/roster/allocations/${alloc.id}/leave-reassign`, {
      replacementUserId: Number(replacementUserId),
      leaveDate,
    });
    setPopover(null);
    setPopoverMode('menu');
    await loadAllocations(weekStart);
    showToast(res.data.message || 'Relief nurse assigned.');
  };

  const handleMoveStation = async (alloc, targetKey) => {
    if (!targetKey) return;
    const targetStation = allStationsList.find(
      (s) => `${s.stationType}::${s.stationKey}` === targetKey
    );
    if (!targetStation) return;
    const nextSlot = findNextOpenSlot(
      targetStation.stationType,
      targetStation.stationKey,
      targetStation.maxSlots
    );
    if (!nextSlot) {
      setError(`No open slots in ${targetStation.stationLabel}.`);
      return;
    }
    await api.delete(`/roster/allocations/${alloc.id}`);
    await api.post('/roster/allocations', {
      weekStartDate: weekStart,
      stationType: targetStation.stationType,
      stationKey: String(targetStation.stationKey),
      stationLabel: targetStation.stationLabel,
      slotNumber: nextSlot,
      userId: alloc.userId,
      shiftType: alloc.shiftType,
    });
    setPopover(null);
    setPopoverMode('menu');
    await loadAllocations(weekStart);
    showToast(`Moved ${alloc.staffName} to ${targetStation.stationLabel}.`);
  };

  const handleRemoveSlot = async (alloc) => {
    await api.delete(`/roster/allocations/${alloc.id}`);
    setPopover(null);
    setPopoverMode('menu');
    await loadAllocations(weekStart);
    showToast(`${alloc.staffName} moved back to standby.`);
  };

  // Build station definitions for tabs & Move dropdown
  const doctorStations = data.doctors.map((doc) => ({
    stationType: 'DoctorOP',
    stationKey: String(doc.id),
    stationLabel: doc.fullName,
    subtitle: `${doc.qualification || doc.specialization || 'Doctor'} • ${doc.staffCode}`,
    maxSlots: 2,
  }));

  const floorStations = FLOOR_STATIONS.map((f) => ({
    stationType: 'FloorWard',
    stationKey: f.key,
    stationLabel: f.key,
    subtitle: f.subtitle,
    maxSlots: 5,
  }));

  const receptionStations = [
    {
      stationType: 'Reception',
      stationKey: 'Reception',
      stationLabel: 'Reception & Token Counter',
      subtitle: 'Front desk & OP token support',
      maxSlots: 3,
    },
  ];

  const medicalStations = [
    {
      stationType: 'Medical',
      stationKey: 'Medical',
      stationLabel: 'Medical / Pharmacy Counter',
      subtitle: 'Dispensing & counter support',
      maxSlots: 3,
    },
  ];

  const allStationsList = [
    ...doctorStations,
    ...floorStations,
    ...receptionStations,
    ...medicalStations,
  ];

  const visibleStations =
    activeStation === 'DoctorOP'
      ? doctorStations
      : activeStation === 'FloorWard'
      ? floorStations
      : activeStation === 'Reception'
      ? receptionStations
      : medicalStations;

  const filteredStandbyForDrawer = data.freeNurses.filter((n) => {
    const q = drawerSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      (n.fullName || '').toLowerCase().includes(q) ||
      (n.staffCode || '').toLowerCase().includes(q)
    );
  });

  const filteredAvailableTabNurses = data.freeNurses.filter((n) => {
    const q = availableSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      (n.fullName || '').toLowerCase().includes(q) ||
      (n.staffCode || '').toLowerCase().includes(q)
    );
  });

  const coverageBadgeClass = (filled, max) => {
    if (filled >= max) return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    if (filled > 0) return 'bg-amber-50 text-amber-700 border-amber-200';
    return 'bg-rose-50 text-rose-600 border-rose-200';
  };

  return (
    <div className="space-y-5">
      <Toast message={toast} onClose={() => setToast('')} />

      {/* 1. Single-Row Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Duty Roster</h1>
          <p className="text-sm text-slate-500">
            Interactive station matrix • Drag standby nurses or click chips for quick actions
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex items-center rounded-full bg-white border border-slate-200 p-1 shadow-xs">
            <button
              type="button"
              onClick={() => setWeekStart(addDaysISO(weekStart, -7))}
              className="p-1.5 rounded-full hover:bg-slate-100 text-slate-600 cursor-pointer transition"
              title="Previous Week"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="px-3 text-xs font-bold text-slate-800 tabular-nums">
              {formatWeekRange(data.weekStartDate || weekStart, data.weekEndDate || addDaysISO(weekStart, 6))}
            </span>
            <button
              type="button"
              onClick={() => setWeekStart(addDaysISO(weekStart, 7))}
              className="p-1.5 rounded-full hover:bg-slate-100 text-slate-600 cursor-pointer transition"
              title="Next Week"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          {canEdit && (
            <button
              type="button"
              onClick={handleCopyPrevious}
              className="inline-flex items-center gap-1.5 bg-white border border-slate-200 hover:border-[var(--hms-primary-border)] text-slate-700 rounded-xl px-3.5 py-2 text-sm font-medium cursor-pointer transition shadow-xs"
            >
              <Copy className="w-4 h-4 text-slate-500" /> Copy Previous Week
            </button>
          )}
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-rose-50 text-rose-700 text-xs font-semibold border border-rose-200 flex items-center justify-between">
          <span>{error}</span>
          <button type="button" onClick={() => setError('')} className="text-rose-500 hover:text-rose-700 cursor-pointer">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* 2. Segmented Tabs (Including Available Nurses) */}
      <div className="inline-flex max-w-full whitespace-nowrap overflow-x-auto flex-nowrap gap-1 bg-slate-100 p-1 rounded-xl border border-slate-200">
        {[
          { key: 'DoctorOP', label: 'OP Rooms', icon: Stethoscope },
          { key: 'FloorWard', label: 'Floors & Wards', icon: Building2 },
          { key: 'Reception', label: 'Reception', icon: ClipboardList },
          { key: 'Medical', label: 'Medical', icon: Pill },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = activeStation === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveStation(tab.key)}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-bold cursor-pointer transition-all shrink-0 ${
                active ? 'bg-[var(--hms-primary)] text-white shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Icon className="w-3.5 h-3.5" strokeWidth={1.85} />
              {tab.label}
            </button>
          );
        })}

        <button
          type="button"
          onClick={() => setActiveStation('Available')}
          className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-bold cursor-pointer transition-all shrink-0 ${
            activeStation === 'Available'
              ? 'bg-[var(--hms-primary)] text-white shadow-sm'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <span
            className={`w-2 h-2 rounded-full ${
              activeStation === 'Available' ? 'bg-emerald-300' : 'bg-emerald-500'
            }`}
          />
          <span>Available Nurses</span>
          <span
            className={`px-1.5 py-0.5 rounded-full text-[10px] font-extrabold tabular-nums ${
              activeStation === 'Available'
                ? 'bg-white/20 text-white'
                : 'bg-emerald-100 text-emerald-700'
            }`}
          >
            {data.freeNurses.length}
          </span>
        </button>
      </div>

      {/* 3. Main Panel: Available Nurses Grid OR Unified Master Matrix Card */}
      {loading ? (
        <SkeletonCards count={4} />
      ) : activeStation === 'Available' ? (
        <div className="bg-white rounded-2xl border border-slate-100 shadow-[0_4px_20px_rgba(15,23,42,0.04)] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                Available Nurses ({data.freeNurses.length} Free)
              </h2>
              <p className="text-xs text-slate-500">
                Unassigned nurses for this week • Assign directly to any station
              </p>
            </div>
            <div className="relative w-full sm:w-64">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={availableSearch}
                onChange={(e) => setAvailableSearch(e.target.value)}
                placeholder="Search available nurse..."
                className="w-full pl-8 pr-3 py-2 text-xs rounded-xl border border-slate-200"
              />
            </div>
          </div>

          {filteredAvailableTabNurses.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-400">
              {data.freeNurses.length === 0
                ? 'All nurses are assigned to stations this week.'
                : 'No available nurses match your search.'}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
              {filteredAvailableTabNurses.map((n) => (
                <div
                  key={n.userId}
                  className="rounded-xl border border-slate-200/80 bg-slate-50/50 hover:bg-white hover:border-[var(--hms-primary-border)] p-3.5 flex flex-col justify-between gap-3 transition"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="h-9 w-9 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200/70 text-xs font-bold flex items-center justify-center shrink-0">
                      {getInitials(n.fullName)}
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-slate-900 truncate">{n.fullName}</div>
                      <span className="inline-block mt-0.5 px-1.5 py-0.5 rounded bg-white border border-slate-200 font-mono text-[10px] font-semibold text-slate-500">
                        {n.staffCode}
                      </span>
                    </div>
                  </div>
                  {canEdit && (
                    <button
                      type="button"
                      onClick={() => {
                        setAssignNurseDrawer(n);
                        setDrawerShift('Day');
                      }}
                      className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--hms-primary-soft)] hover:bg-[var(--hms-primary)] text-[var(--hms-primary-hover)] hover:text-white border border-[var(--hms-primary-border)]/70 text-xs font-bold transition cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" /> Assign to Station
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-100 shadow-[0_4px_20px_rgba(15,23,42,0.04)]">
          {/* Matrix Header */}
          <div className="hidden md:grid grid-cols-12 items-center px-5 py-3 border-b border-slate-100 bg-slate-50/70 rounded-t-2xl text-[11px] font-bold uppercase tracking-wider text-slate-500">
            <div className="col-span-4">Station / Doctor</div>
            <div className="col-span-6">Assigned Team (Drop Zone)</div>
            <div className="col-span-2 text-right">Coverage</div>
          </div>

          {visibleStations.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              {activeStation === 'DoctorOP'
                ? 'No active Doctors found. Create an active Doctor in Finance & Ops → Staff & Users to assign OP Room nurses.'
                : 'No stations found in this category.'}
            </div>
          ) : (
            visibleStations.map((station) => {
              const rowKey = `${station.stationType}::${station.stationKey}`;
              const assigned = getStationAllocations(station.stationType, station.stationKey);
              const filled = assigned.length;
              const isDragTarget = dragOverRowKey === rowKey;
              const hasOpenSlots = filled < station.maxSlots;

              return (
                <div
                  key={rowKey}
                  onDragOver={(e) => {
                    if (!canEdit) return;
                    e.preventDefault();
                    if (dragOverRowKey !== rowKey) setDragOverRowKey(rowKey);
                  }}
                  onDragLeave={() => {
                    if (dragOverRowKey === rowKey) setDragOverRowKey(null);
                  }}
                  onDrop={(e) => handleDropOnStation(e, station)}
                  className={`grid grid-cols-1 md:grid-cols-12 items-center gap-3 px-5 py-3.5 border-b border-slate-100 last:border-b-0 transition ${
                    isDragTarget ? 'bg-[var(--hms-primary-soft)]/60 ring-2 ring-inset ring-[var(--hms-primary-border)]' : 'hover:bg-[var(--hms-primary-soft)]/25'
                  }`}
                >
                  {/* Col 1-4: Station / Doctor */}
                  <div className="md:col-span-4 flex items-center gap-3 min-w-0">
                    <div className="h-9 w-9 rounded-full bg-[var(--hms-primary-soft)] text-[var(--hms-primary-hover)] font-bold text-xs flex items-center justify-center shrink-0">
                      {getInitials(station.stationLabel)}
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-slate-900 truncate">{station.stationLabel}</div>
                      <div className="text-xs text-slate-500 truncate">{station.subtitle}</div>
                    </div>
                  </div>

                  {/* Col 5-10: Assigned Team (Drop Zone) */}
                  <div className="md:col-span-6 flex flex-wrap items-center gap-2 min-w-0">
                    {assigned.map((alloc) => {
                      const isPopoverOpen = popover?.alloc?.id === alloc.id;
                      return (
                        <div key={alloc.id} className="relative">
                          <button
                            type="button"
                            onClick={() => {
                              if (!canEdit) return;
                              if (isPopoverOpen) {
                                setPopover(null);
                                setPopoverMode('menu');
                              } else {
                                setPopover({ alloc, station });
                                setPopoverMode('menu');
                              }
                            }}
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-xs font-semibold border transition ${
                              canEdit ? 'cursor-pointer' : 'cursor-default'
                            } ${
                              alloc.isRelief
                                ? 'bg-amber-50 border-amber-200 text-amber-900 hover:bg-amber-100/70'
                                : isPopoverOpen
                                ? 'bg-[var(--hms-primary-soft)] border-[var(--hms-primary)] text-[var(--hms-primary-text)] ring-2 ring-[var(--hms-primary-soft)]'
                                : 'bg-slate-50 border-slate-200 text-slate-800 hover:border-[var(--hms-primary-border)] hover:bg-[var(--hms-primary-soft)]/40'
                            }`}
                          >
                            <span className="h-5 w-5 rounded-full bg-white border border-slate-200 text-slate-700 text-[10px] font-bold flex items-center justify-center shrink-0">
                              {getInitials(alloc.staffName)}
                            </span>
                            <span className="whitespace-nowrap">{alloc.staffName}</span>
                            {alloc.shiftType === 'Day' ? (
                              <Sun className="w-3 h-3 text-amber-500 shrink-0" />
                            ) : (
                              <Moon className="w-3 h-3 text-[var(--hms-primary-hover)] shrink-0" />
                            )}
                          </button>

                          {/* 4. One-Click Nurse Chip Popover */}
                          {isPopoverOpen && (
                            <div
                              ref={popoverRef}
                              className="absolute left-0 top-full mt-1.5 z-50 w-64 bg-white rounded-2xl border border-slate-200 shadow-xl p-2 space-y-1"
                            >
                              <div className="px-2.5 py-1.5 border-b border-slate-100 flex items-center justify-between">
                                <div className="min-w-0">
                                  <div className="text-xs font-bold text-slate-900 truncate">{alloc.staffName}</div>
                                  <div className="text-[10px] font-mono text-slate-400">
                                    {alloc.staffCode} • {alloc.shiftType} Shift
                                  </div>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setPopover(null);
                                    setPopoverMode('menu');
                                  }}
                                  className="text-slate-400 hover:text-slate-600 cursor-pointer"
                                >
                                  <X className="w-3.5 h-3.5" />
                                </button>
                              </div>

                              {popoverMode === 'menu' && (
                                <div className="space-y-0.5 pt-0.5">
                                  <button
                                    type="button"
                                    onClick={() => setPopoverMode('leave')}
                                    className="w-full flex items-center gap-2 px-2.5 py-2 rounded-xl text-xs font-medium text-amber-700 hover:bg-amber-50 cursor-pointer text-left"
                                  >
                                    <RefreshCw className="w-3.5 h-3.5 shrink-0" /> Mark Leave &amp; Pick Relief
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleSwitchShift(alloc)}
                                    className="w-full flex items-center gap-2 px-2.5 py-2 rounded-xl text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer text-left"
                                  >
                                    {alloc.shiftType === 'Day' ? (
                                      <Moon className="w-3.5 h-3.5 text-[var(--hms-primary-hover)] shrink-0" />
                                    ) : (
                                      <Sun className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                                    )}
                                    Switch Shift (Day ↔ Night)
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setPopoverMode('move')}
                                    className="w-full flex items-center gap-2 px-2.5 py-2 rounded-xl text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer text-left"
                                  >
                                    <ArrowRightLeft className="w-3.5 h-3.5 text-[var(--hms-primary-hover)] shrink-0" /> Move to Another Station
                                  </button>
                                  <div className="border-t border-slate-100 my-1" />
                                  <button
                                    type="button"
                                    onClick={() => handleRemoveSlot(alloc)}
                                    className="w-full flex items-center gap-2 px-2.5 py-2 rounded-xl text-xs font-medium text-rose-600 hover:bg-rose-50 cursor-pointer text-left"
                                  >
                                    <Trash2 className="w-3.5 h-3.5 shrink-0" /> Unassign / Send to Standby
                                  </button>
                                </div>
                              )}

                              {popoverMode === 'leave' && (
                                <div className="p-1.5 space-y-2">
                                  <div className="text-[11px] font-semibold text-amber-800">
                                    Pick 1-click relief nurse:
                                  </div>
                                  <div className="max-h-40 overflow-y-auto space-y-1">
                                    {data.freeNurses.length === 0 ? (
                                      <div className="text-[11px] text-slate-400 py-2 text-center">
                                        No free nurses in standby.
                                      </div>
                                    ) : (
                                      data.freeNurses.map((n) => (
                                        <button
                                          key={n.userId}
                                          type="button"
                                          onClick={() => handleLeaveReassign(alloc, n.userId)}
                                          className="w-full flex items-center justify-between px-2 py-1.5 rounded-lg text-xs hover:bg-emerald-50 text-slate-800 cursor-pointer"
                                        >
                                          <span className="font-medium truncate">{n.fullName}</span>
                                          <span className="font-mono text-[10px] text-slate-400">{n.staffCode}</span>
                                        </button>
                                      ))
                                    )}
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => setPopoverMode('menu')}
                                    className="text-[11px] text-slate-500 hover:text-slate-800 cursor-pointer"
                                  >
                                    ← Back
                                  </button>
                                </div>
                              )}

                              {popoverMode === 'move' && (
                                <div className="p-1.5 space-y-2">
                                  <div className="text-[11px] font-semibold text-slate-700">
                                    Move to station with open slot:
                                  </div>
                                  <select
                                    defaultValue=""
                                    onChange={(e) => {
                                      if (e.target.value) handleMoveStation(alloc, e.target.value);
                                    }}
                                    className="w-full px-2 py-1.5 rounded-lg border border-slate-200 text-xs"
                                  >
                                    <option value="">-- Select Target Station --</option>
                                    {allStationsList
                                      .filter((s) => `${s.stationType}::${s.stationKey}` !== rowKey)
                                      .map((s) => {
                                        const sKey = `${s.stationType}::${s.stationKey}`;
                                        const openSlot = findNextOpenSlot(s.stationType, s.stationKey, s.maxSlots);
                                        return (
                                          <option key={sKey} value={sKey} disabled={!openSlot}>
                                            {s.stationLabel} {openSlot ? '' : '(Full)'}
                                          </option>
                                        );
                                      })}
                                  </select>
                                  <button
                                    type="button"
                                    onClick={() => setPopoverMode('menu')}
                                    className="text-[11px] text-slate-500 hover:text-slate-800 cursor-pointer"
                                  >
                                    ← Back
                                  </button>
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}

                    {canEdit && hasOpenSlots && (
                      <button
                        type="button"
                        onClick={() => {
                          setDrawerStation(station);
                          setDrawerSearch('');
                          setDrawerShift('Day');
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full border border-dashed border-slate-300 hover:border-[var(--hms-primary)] hover:bg-[var(--hms-primary-soft)]/50 text-slate-500 hover:text-[var(--hms-primary-hover)] text-xs font-medium cursor-pointer transition"
                      >
                        <Plus className="w-3.5 h-3.5" /> Assign
                      </button>
                    )}

                    {!canEdit && assigned.length === 0 && (
                      <span className="text-xs text-slate-400">No nurses assigned</span>
                    )}
                  </div>

                  {/* Col 11-12: Coverage + Manage */}
                  <div className="md:col-span-2 flex items-center justify-between md:justify-end gap-2.5">
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border tabular-nums ${coverageBadgeClass(
                        filled,
                        station.maxSlots
                      )}`}
                    >
                      {filled}/{station.maxSlots}
                    </span>
                    {canEdit && (
                      <button
                        type="button"
                        onClick={() => {
                          setDrawerStation(station);
                          setDrawerSearch('');
                          setDrawerShift('Day');
                        }}
                        className="text-xs font-semibold text-[var(--hms-primary-hover)] hover:text-[var(--hms-primary-text)] hover:underline cursor-pointer whitespace-nowrap"
                      >
                        Manage →
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* 5. Right-Side Slide-Over Drawer for + Assign / Manage */}
      {drawerStation && (
        <div
          className="fixed inset-0 z-[100] bg-slate-900/35 backdrop-blur-xs flex justify-end"
          onClick={() => setDrawerStation(null)}
        >
          <div
            className="w-full max-w-md h-full bg-white border-l border-slate-200 shadow-2xl flex flex-col justify-between overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Drawer Header */}
            <div className="p-5 border-b border-slate-100 flex items-center justify-between">
              <div className="min-w-0">
                <h2 className="text-base font-bold text-slate-900 truncate">{drawerStation.stationLabel}</h2>
                <p className="text-xs text-slate-500 truncate">{drawerStation.subtitle}</p>
              </div>
              <button
                type="button"
                onClick={() => setDrawerStation(null)}
                className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Drawer Body */}
            <div className="flex-1 overflow-y-auto p-5 space-y-5">
              {/* Current Assigned */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Assigned Team
                  </span>
                  <span className="text-xs font-bold text-slate-700 tabular-nums">
                    {getStationAllocations(drawerStation.stationType, drawerStation.stationKey).length} /{' '}
                    {drawerStation.maxSlots}
                  </span>
                </div>

                {getStationAllocations(drawerStation.stationType, drawerStation.stationKey).length === 0 ? (
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-100 text-xs text-slate-400">
                    No nurses assigned to this station yet.
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100 border border-slate-100 rounded-xl overflow-hidden">
                    {getStationAllocations(drawerStation.stationType, drawerStation.stationKey).map((alloc) => (
                      <div key={alloc.id} className="px-3 py-2.5 flex items-center justify-between gap-2 bg-white">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="h-7 w-7 rounded-full bg-[var(--hms-primary-soft)] text-[var(--hms-primary-hover)] text-[10px] font-bold flex items-center justify-center shrink-0">
                            {getInitials(alloc.staffName)}
                          </span>
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-slate-900 truncate">{alloc.staffName}</div>
                            <div className="text-[10px] font-mono text-slate-400">{alloc.staffCode}</div>
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleSwitchShift(alloc)}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-semibold cursor-pointer"
                            title="Switch Day/Night"
                          >
                            {alloc.shiftType === 'Day' ? (
                              <Sun className="w-3 h-3 text-amber-500" />
                            ) : (
                              <Moon className="w-3 h-3 text-[var(--hms-primary-hover)]" />
                            )}
                            {alloc.shiftType}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRemoveSlot(alloc)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                            title="Unassign"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Standby Nurses 1-Click Assign */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Standby Nurses ({data.freeNurses.length} Free)
                  </span>
                  <div className="inline-flex rounded-lg bg-slate-100 p-0.5 border border-slate-200">
                    {['Day', 'Night'].map((s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => setDrawerShift(s)}
                        className={`px-2.5 py-1 rounded-md text-[11px] font-bold cursor-pointer transition ${
                          drawerShift === s ? 'bg-[var(--hms-primary)] text-white' : 'text-slate-600'
                        }`}
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={drawerSearch}
                    onChange={(e) => setDrawerSearch(e.target.value)}
                    placeholder="Search standby nurse..."
                    className="w-full pl-8 pr-3 py-2 text-xs rounded-xl border border-slate-200"
                  />
                </div>

                <div className="divide-y divide-slate-100 border border-slate-100 rounded-xl overflow-hidden">
                  {filteredStandbyForDrawer.length === 0 ? (
                    <div className="p-4 text-center text-xs text-slate-400">
                      No matching standby nurses available.
                    </div>
                  ) : (
                    filteredStandbyForDrawer.map((n) => {
                      const full =
                        getStationAllocations(drawerStation.stationType, drawerStation.stationKey).length >=
                        drawerStation.maxSlots;
                      return (
                        <div key={n.userId} className="px-3 py-2.5 flex items-center justify-between gap-2 bg-white hover:bg-slate-50/70">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span className="h-7 w-7 rounded-full bg-emerald-50 text-emerald-700 text-[10px] font-bold flex items-center justify-center shrink-0">
                              {getInitials(n.fullName)}
                            </span>
                            <div className="min-w-0">
                              <div className="text-xs font-semibold text-slate-900 truncate">{n.fullName}</div>
                              <div className="text-[10px] font-mono text-slate-400">{n.staffCode}</div>
                            </div>
                          </div>
                          <button
                            type="button"
                            disabled={full}
                            onClick={() => assignNurseToStation(drawerStation, n.userId, drawerShift)}
                            className={`px-3 py-1 rounded-lg text-xs font-bold transition shrink-0 ${
                              full
                                ? 'bg-slate-100 text-slate-400 cursor-not-allowed'
                                : 'bg-[var(--hms-primary)] hover:bg-[var(--hms-primary-hover)] text-white cursor-pointer'
                            }`}
                          >
                            {full ? 'Full' : 'Assign'}
                          </button>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            </div>

            {/* Drawer Footer */}
            <div className="p-4 border-t border-slate-100 bg-slate-50/60 flex justify-end">
              <button
                type="button"
                onClick={() => setDrawerStation(null)}
                className="px-4 py-2 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
      {/* 6. Right-Side Slide-Over Drawer for Assigning an Available Nurse to a Station */}
      {assignNurseDrawer && (
        <div
          className="fixed inset-0 z-[100] bg-slate-900/35 backdrop-blur-xs flex justify-end"
          onClick={() => setAssignNurseDrawer(null)}
        >
          <div
            className="w-full max-w-md h-full bg-white border-l border-slate-200 shadow-2xl flex flex-col justify-between overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-5 border-b border-slate-100 flex items-center justify-between">
              <div className="flex items-center gap-3 min-w-0">
                <div className="h-9 w-9 rounded-full bg-emerald-50 text-emerald-700 text-xs font-bold flex items-center justify-center shrink-0">
                  {getInitials(assignNurseDrawer.fullName)}
                </div>
                <div className="min-w-0">
                  <h2 className="text-base font-bold text-slate-900 truncate">{assignNurseDrawer.fullName}</h2>
                  <p className="text-xs font-mono text-slate-400">{assignNurseDrawer.staffCode} • Pick a Station</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setAssignNurseDrawer(null)}
                className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Select Shift</span>
                <div className="inline-flex rounded-lg bg-slate-100 p-0.5 border border-slate-200">
                  {['Day', 'Night'].map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setDrawerShift(s)}
                      className={`px-3 py-1 rounded-md text-xs font-bold cursor-pointer transition ${
                        drawerShift === s ? 'bg-[var(--hms-primary)] text-white' : 'text-slate-600'
                      }`}
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>

              <div className="divide-y divide-slate-100 border border-slate-100 rounded-xl overflow-hidden">
                {allStationsList.map((st) => {
                  const filled = getStationAllocations(st.stationType, st.stationKey).length;
                  const isFull = filled >= st.maxSlots;
                  return (
                    <div
                      key={`${st.stationType}::${st.stationKey}`}
                      className="px-3.5 py-3 flex items-center justify-between gap-3 bg-white hover:bg-slate-50/70"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-slate-900 truncate">{st.stationLabel}</div>
                        <div className="text-[11px] text-slate-500 truncate">{st.subtitle}</div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold border tabular-nums ${coverageBadgeClass(
                            filled,
                            st.maxSlots
                          )}`}
                        >
                          {filled}/{st.maxSlots}
                        </span>
                        <button
                          type="button"
                          disabled={isFull}
                          onClick={async () => {
                            await assignNurseToStation(st, assignNurseDrawer.userId, drawerShift);
                            setAssignNurseDrawer(null);
                          }}
                          className={`px-3 py-1 rounded-lg text-xs font-bold transition ${
                            isFull
                              ? 'bg-slate-100 text-slate-400 cursor-not-allowed'
                              : 'bg-[var(--hms-primary)] hover:bg-[var(--hms-primary-hover)] text-white cursor-pointer'
                          }`}
                        >
                          {isFull ? 'Full' : 'Assign'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="p-4 border-t border-slate-100 bg-slate-50/60 flex justify-end">
              <button
                type="button"
                onClick={() => setAssignNurseDrawer(null)}
                className="px-4 py-2 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
