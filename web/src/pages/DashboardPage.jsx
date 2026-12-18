import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BedDouble,
  CheckCircle2,
  Pill,
  Plus,
  ReceiptIndianRupee,
  Stethoscope,
  UserCheck,
  Users,
  WalletCards,
  CalendarClock,
} from 'lucide-react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { SkeletonCards } from '../components/SkeletonLoader';

function useCountUp(target, duration = 350, isDecimal = false) {
  const [display, setDisplay] = useState(0);

  useEffect(() => {
    const end = Number(target) || 0;
    if (end === 0) {
      setDisplay(0);
      return;
    }
    let rafId;
    const startTime = performance.now();
    const tick = (now) => {
      const progress = Math.min(1, (now - startTime) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      const val = end * eased;
      setDisplay(isDecimal ? Math.round(val * 100) / 100 : Math.round(val));
      if (progress < 1) rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [target, duration, isDecimal]);

  return display;
}

export default function DashboardPage() {
  const { user } = useAuth();
  const role = user?.role;
  const todayStr = new Date().toLocaleDateString('en-CA');

  const isAdmin = role === 'Admin';
  const isManager = role === 'Manager';
  const isReception = role === 'Reception';
  const isDoctor = role === 'Doctor';
  const isFinance = isAdmin || isManager;

  const [loading, setLoading] = useState(true);
  const [summary, setSummary] = useState(null);
  const [nurseStats, setNurseStats] = useState(null);
  const [opList, setOpList] = useState([]);
  const [rooms, setRooms] = useState([]);
  const [nurses, setNurses] = useState([]);
  const [allocations, setAllocations] = useState([]);
  const [medicines, setMedicines] = useState([]);
  const [pendingBills, setPendingBills] = useState([]);
  const [ledger, setLedger] = useState([]);
  const [expenses, setExpenses] = useState([]);
  const [todayNet, setTodayNet] = useState(0);
  const [todayIncome, setTodayIncome] = useState(0);
  const [todayExpense, setTodayExpense] = useState(0);

  useEffect(() => {
    const loadAll = async () => {
      try {
        const requests = [
          api.get('/dashboard/summary').catch(() => ({ data: null })),
          isFinance || isReception
            ? api.get('/dashboard/stats').catch(() => ({ data: null }))
            : Promise.resolve({ data: null }),
          isAdmin || isReception || isDoctor
            ? api.get(`/op/appointments?date=${todayStr}`).catch(() => ({ data: [] }))
            : Promise.resolve({ data: [] }),
          isAdmin || isReception
            ? api.get('/ip/rooms').catch(() => ({ data: [] }))
            : Promise.resolve({ data: [] }),
          isFinance
            ? api.get('/nurses/availability').catch(() => ({ data: [] }))
            : Promise.resolve({ data: [] }),
          isFinance
            ? api.get('/roster/allocations').catch(() => ({ data: { allocations: [] } }))
            : Promise.resolve({ data: { allocations: [] } }),
          isAdmin
            ? api.get('/medicines').catch(() => ({ data: [] }))
            : Promise.resolve({ data: [] }),
          isAdmin || isReception
            ? api.get('/billing/invoices?status=Pending').catch(() => ({ data: { items: [] } }))
            : Promise.resolve({ data: { items: [] } }),
          isFinance
            ? api.get(`/accounts/summary?date=${todayStr}`).catch(() => ({ data: null }))
            : Promise.resolve({ data: null }),
          isFinance
            ? api.get('/accounts/ledger').catch(() => ({ data: [] }))
            : Promise.resolve({ data: [] }),
          isFinance
            ? api.get('/accounts/expenses').catch(() => ({ data: [] }))
            : Promise.resolve({ data: [] }),
        ];

        const [
          sumRes,
          statsRes,
          opRes,
          roomRes,
          nurseRes,
          allocRes,
          medRes,
          billRes,
          accRes,
          ledRes,
          expRes,
        ] = await Promise.all(requests);

        setSummary(sumRes.data);
        setNurseStats(statsRes.data);
        setOpList(Array.isArray(opRes.data) ? opRes.data : []);
        setRooms(Array.isArray(roomRes.data) ? roomRes.data : []);
        setNurses(Array.isArray(nurseRes.data) ? nurseRes.data : []);
        setAllocations(allocRes.data?.allocations || []);
        setMedicines(Array.isArray(medRes.data) ? medRes.data : []);
        setPendingBills(Array.isArray(billRes.data?.items) ? billRes.data.items : []);
        setLedger(Array.isArray(ledRes.data) ? ledRes.data : []);
        setExpenses(Array.isArray(expRes.data) ? expRes.data : []);
        if (accRes.data) {
          setTodayNet(accRes.data.todayNet ?? 0);
          setTodayIncome(accRes.data.todayIncome ?? 0);
          setTodayExpense(accRes.data.todayExpense ?? 0);
        }
      } finally {
        setLoading(false);
      }
    };
    loadAll();
  }, [role, isAdmin, isManager, isReception, isDoctor, isFinance, todayStr]);

  const waitingOps = opList.filter((o) => o.status !== 'Consulted' && o.status !== 'Completed').length;
  const completedOps = opList.filter((o) => o.status === 'Consulted' || o.status === 'Completed').length;
  const opTotal = summary?.todayOpCount ?? opList.length;

  const totalRooms = rooms.length;
  const occupiedRooms = rooms.filter((r) => r.bedStatus === 'Occupied').length;
  const availableRooms = rooms.filter((r) => r.bedStatus === 'Available').length;
  const activeIpCount = summary?.activeIpCount ?? occupiedRooms;
  const occupancyPct = totalRooms > 0 ? Math.min(100, Math.round((activeIpCount / totalRooms) * 100)) : 0;

  const totalNurses = nurseStats?.totalNurses ?? nurses.length;
  const freeNurses =
    nurseStats?.availableNurses ?? nurses.filter((n) => n.isDayAvailable && n.isNightAvailable).length;
  const assignedNurses = nurseStats?.assignedNurses ?? Math.max(0, totalNurses - freeNurses);

  const animOp = useCountUp(!loading ? opTotal : 0, 350);
  const animIp = useCountUp(!loading ? activeIpCount : 0, 350);
  const animFreeNurses = useCountUp(!loading ? freeNurses : 0, 350);
  const animNet = useCountUp(!loading ? todayNet : 0, 350, true);
  const animPendingBills = useCountUp(!loading ? pendingBills.length : 0, 350);

  if (loading) {
    return (
      <div className="space-y-5">
        <SkeletonCards count={4} />
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="h-64 rounded-2xl bg-white border border-slate-200/80 skeleton-shimmer" />
          <div className="h-64 rounded-2xl bg-white border border-slate-200/80 skeleton-shimmer" />
        </div>
      </div>
    );
  }

  // Finance breakdown (Admin & Manager ONLY)
  const todayLedger = ledger.filter((l) => (l.transactionDate || '').slice(0, 10) === todayStr);
  const todayOpFees = todayLedger
    .filter((l) => (l.category || '').toLowerCase().includes('op'))
    .reduce((s, l) => s + Number(l.amount || 0), 0);
  const todayIpBills = todayLedger
    .filter((l) => (l.category || '').toLowerCase().includes('ip'))
    .reduce((s, l) => s + Number(l.amount || 0), 0);
  const todayPharmBills = todayLedger
    .filter((l) => {
      const cat = (l.category || '').toLowerCase();
      return cat.includes('pharm') || cat.includes('med') || cat.includes('lab');
    })
    .reduce((s, l) => s + Number(l.amount || 0), 0);
  const todayExpTotal =
    todayExpense ||
    expenses
      .filter((e) => (e.expenseDate || '').slice(0, 10) === todayStr)
      .reduce((s, e) => s + Number(e.amount || 0), 0);

  const lowStockCount = medicines.filter(
    (m) => Number(m.stockQuantity ?? 0) <= Number(m.lowStockThreshold ?? 10)
  ).length;
  const nursesOnLeaveCount = allocations.filter((a) => a.isOnLeave).length;

  const sortedOps = [...opList].sort((a, b) => {
    const aDone = a.status === 'Completed' || a.status === 'Consulted' ? 1 : 0;
    const bDone = b.status === 'Completed' || b.status === 'Consulted' ? 1 : 0;
    if (aDone !== bDone) return aDone - bDone;
    return (a.dailyTokenSeq || 0) - (b.dailyTokenSeq || 0);
  });
  const topFiveOps = sortedOps.slice(0, 5);

  const activeAllocations = allocations.filter((a) => !a.isOnLeave);
  const stationSummary = [
    {
      label: 'OP Rooms',
      count: activeAllocations.filter((a) => a.stationType === 'DoctorOP').length,
      target: 'Doctor Assistance',
    },
    {
      label: '1st & 2nd Floors',
      count: activeAllocations.filter(
        (a) => a.stationType === 'FloorWard' && (a.stationKey === '1st Floor' || a.stationKey === '2nd Floor')
      ).length,
      target: 'IP Floors',
    },
    {
      label: 'General Ward',
      count: activeAllocations.filter(
        (a) => a.stationType === 'FloorWard' && (a.stationKey === 'General Ward' || a.stationKey === 'ICU')
      ).length,
      target: 'Ward & ICU',
    },
    {
      label: 'Reception',
      count: activeAllocations.filter((a) => a.stationType === 'Reception').length,
      target: 'Token Desk',
    },
    {
      label: 'Pharmacy',
      count: activeAllocations.filter((a) => a.stationType === 'Medical').length,
      target: 'Counter',
    },
  ];

  // DOCTOR-ONLY DASHBOARD (No finance, no inventory, no rooms)
  if (isDoctor) {
    return (
      <div className="space-y-5">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Link
            to="/op"
            className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-[0_4px_20px_rgba(15,23,42,0.04)] hover:border-[var(--hms-primary-border)] transition-all flex items-start gap-4"
          >
            <div className="h-11 w-11 rounded-full bg-[var(--hms-primary-soft)] text-[var(--hms-primary)] flex items-center justify-center shrink-0">
              <Stethoscope className="w-5 h-5" />
            </div>
            <div>
              <div className="text-xs font-semibold text-[#64748B]">My OP Queue Today</div>
              <div className="text-2xl font-extrabold text-[#0F172A] tabular-nums mt-0.5">{animOp}</div>
            </div>
          </Link>

          <Link
            to="/op"
            className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-[0_4px_20px_rgba(15,23,42,0.04)] hover:border-amber-300 transition-all flex items-start gap-4"
          >
            <div className="h-11 w-11 rounded-full bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
              <Users className="w-5 h-5" />
            </div>
            <div>
              <div className="text-xs font-semibold text-[#64748B]">Waiting to Consult</div>
              <div className="text-2xl font-extrabold text-[#0F172A] tabular-nums mt-0.5">{waitingOps}</div>
            </div>
          </Link>

          <Link
            to="/op"
            className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-[0_4px_20px_rgba(15,23,42,0.04)] hover:border-emerald-300 transition-all flex items-start gap-4"
          >
            <div className="h-11 w-11 rounded-full bg-emerald-50 text-[#10B981] flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-5 h-5" />
            </div>
            <div>
              <div className="text-xs font-semibold text-[#64748B]">Completed Consultations</div>
              <div className="text-2xl font-extrabold text-[#0F172A] tabular-nums mt-0.5">{completedOps}</div>
            </div>
          </Link>
        </div>

        <div className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-[0_4px_20px_rgba(15,23,42,0.04)]">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-bold text-[#0F172A]">My OP Patient Queue (Today)</h2>
            <Link to="/op" className="inline-flex items-center gap-1 text-xs font-bold text-[var(--hms-primary-hover)] hover:underline">
              Open Consultation Queue <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          {topFiveOps.length === 0 ? (
            <div className="py-8 text-center text-xs text-[#64748B]">No patients in your queue today.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="text-[11px] uppercase text-[#64748B] border-b border-slate-200/80">
                  <tr>
                    <th className="py-2 pr-3 font-semibold">Token #</th>
                    <th className="py-2 pr-3 font-semibold">Patient</th>
                    <th className="py-2 text-right font-semibold">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {topFiveOps.map((op) => {
                    const isDone = op.status === 'Completed' || op.status === 'Consulted';
                    return (
                      <tr key={op.id}>
                        <td className="py-2.5 pr-3 font-mono font-bold text-[var(--hms-primary-hover)] tabular-nums">
                          {op.dailyTokenSeq || 1}
                        </td>
                        <td className="py-2.5 pr-3 font-semibold text-[#0F172A]">{op.patientName}</td>
                        <td className="py-2.5 text-right">
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              isDone
                                ? 'bg-emerald-50 text-[#10B981] border border-emerald-200'
                                : 'bg-amber-50 text-amber-700 border border-amber-200'
                            }`}
                          >
                            {isDone ? 'Completed' : 'Waiting'}
                          </span>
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

  // RECEPTION-ONLY DASHBOARD (OP Tokens, IP Admit/Discharge, Cash Counter & Lab — NO salaries/maintenance/pharmacy)
  if (isReception) {
    const pendingTotalRs = pendingBills.reduce((s, b) => s + Number(b.amount || 0), 0);
    return (
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold text-[#0F172A] tracking-tight">Reception Desk</h1>
            <p className="text-xs text-[#64748B]">OP Tokens, IP Admissions &amp; Cash Counter</p>
          </div>
          <Link
            to="/op?new=1"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl btn-gold text-sm font-bold"
          >
            <Plus className="w-4 h-4" /> New OP Token
          </Link>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <Link
            to="/op"
            className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-[0_4px_20px_rgba(15,23,42,0.04)] hover:border-[var(--hms-primary-border)] transition-all flex items-start gap-4"
          >
            <div className="h-11 w-11 rounded-full bg-[var(--hms-primary-soft)] text-[var(--hms-primary)] flex items-center justify-center shrink-0">
              <Stethoscope className="w-5 h-5" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-xs font-semibold text-[#64748B]">Today&apos;s OP Tokens</div>
              <div className="text-2xl font-extrabold text-[#0F172A] tabular-nums mt-0.5">{animOp}</div>
              <div className="text-[11px] font-semibold text-[#64748B] mt-2 tabular-nums">
                {waitingOps} Waiting • {completedOps} Done
              </div>
            </div>
          </Link>

          <Link
            to="/ip-rooms"
            className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-[0_4px_20px_rgba(15,23,42,0.04)] hover:border-[var(--hms-primary-border)] transition-all flex items-start gap-4"
          >
            <div className="h-11 w-11 rounded-full bg-emerald-50 text-[#10B981] flex items-center justify-center shrink-0">
              <BedDouble className="w-5 h-5" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-xs font-semibold text-[#64748B]">Rooms (Admit &amp; Discharge)</div>
              <div className="text-2xl font-extrabold text-[#0F172A] tabular-nums mt-0.5">
                {availableRooms} <span className="text-sm font-semibold text-slate-400">/ {totalRooms} Free</span>
              </div>
              <div className="text-[11px] font-semibold text-[#64748B] mt-2 tabular-nums">
                {occupiedRooms} Occupied Beds
              </div>
            </div>
          </Link>

          <Link
            to="/cash-counter"
            className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-[0_4px_20px_rgba(15,23,42,0.04)] hover:border-[var(--hms-primary-border)] transition-all flex items-start gap-4"
          >
            <div className="h-11 w-11 rounded-full bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
              <ReceiptIndianRupee className="w-5 h-5" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-xs font-semibold text-[#64748B]">Cash Counter Pending</div>
              <div className="text-2xl font-extrabold text-[#0F172A] tabular-nums mt-0.5">{animPendingBills}</div>
              <div className="text-[11px] font-semibold text-amber-700 mt-2 tabular-nums">
                ₹{pendingTotalRs.toLocaleString('en-IN')} To Collect
              </div>
            </div>
          </Link>

          <Link
            to="/cash-counter"
            className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-[0_4px_20px_rgba(15,23,42,0.04)] hover:border-[var(--hms-primary-border)] transition-all flex items-start gap-4"
          >
            <div className="h-11 w-11 rounded-full bg-[var(--hms-primary-soft)] text-[var(--hms-primary-hover)] flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-5 h-5" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-xs font-semibold text-[#64748B]">Quick Reception Desk</div>
              <div className="text-sm font-extrabold text-[var(--hms-primary-text)] mt-1">Collect &amp; Print Lab</div>
              <div className="text-[11px] font-semibold text-[#64748B] mt-2">
                OP • IP • Lab • Medicine Pay
              </div>
            </div>
          </Link>
        </div>

        <div className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-[0_4px_20px_rgba(15,23,42,0.04)]">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-bold text-[#0F172A]">Today&apos;s OP Queue (Top 5)</h2>
            <Link to="/op" className="inline-flex items-center gap-1 text-xs font-bold text-[var(--hms-primary-hover)] hover:underline">
              Manage OP Tokens <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          {topFiveOps.length === 0 ? (
            <div className="py-8 text-center text-xs text-[#64748B]">No OP tokens generated yet today.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="text-[11px] uppercase text-[#64748B] border-b border-slate-200/80">
                  <tr>
                    <th className="py-2 pr-3 font-semibold">Token #</th>
                    <th className="py-2 pr-3 font-semibold">Patient</th>
                    <th className="py-2 pr-3 font-semibold">Doctor</th>
                    <th className="py-2 text-right font-semibold">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {topFiveOps.map((op) => {
                    const isDone = op.status === 'Completed' || op.status === 'Consulted';
                    return (
                      <tr key={op.id}>
                        <td className="py-2.5 pr-3 font-mono font-bold text-[var(--hms-primary-hover)] tabular-nums">
                          {op.dailyTokenSeq || 1}
                        </td>
                        <td className="py-2.5 pr-3 font-semibold text-[#0F172A]">{op.patientName}</td>
                        <td className="py-2.5 pr-3 text-[#64748B] truncate max-w-[140px]">{op.doctorName}</td>
                        <td className="py-2.5 text-right">
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              isDone
                                ? 'bg-emerald-50 text-[#10B981] border border-emerald-200'
                                : 'bg-amber-50 text-amber-700 border border-amber-200'
                            }`}
                          >
                            {isDone ? 'Completed' : 'Waiting'}
                          </span>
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

  // MANAGER DASHBOARD (Accounts, Salaries, Maintenance, Expenses, Duty Roster — NO OP/IP patient queues)
  if (isManager) {
    return (
      <div className="space-y-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <Link
            to="/accounts"
            className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-[0_4px_20px_rgba(15,23,42,0.04)] hover:border-[var(--hms-primary-border)] transition-all flex items-start gap-4"
          >
            <div className="h-11 w-11 rounded-full bg-[var(--hms-primary-soft)] text-[var(--hms-primary)] flex items-center justify-center shrink-0">
              <WalletCards className="w-5 h-5" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-xs font-semibold text-[#64748B]">Today&apos;s Net Balance</div>
              <div className="text-xl font-extrabold text-[#0F172A] tabular-nums mt-0.5 truncate">
                ₹{Number(animNet).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </div>
              <div className="text-[11px] font-semibold text-[#64748B] mt-2 tabular-nums truncate">
                In: ₹{Number(todayIncome).toLocaleString('en-IN')} • Out: ₹{Number(todayExpTotal).toLocaleString('en-IN')}
              </div>
            </div>
          </Link>

          <Link
            to="/salaries"
            className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-[0_4px_20px_rgba(15,23,42,0.04)] hover:border-[var(--hms-primary-border)] transition-all flex items-start gap-4"
          >
            <div className="h-11 w-11 rounded-full bg-emerald-50 text-[#10B981] flex items-center justify-center shrink-0">
              <Users className="w-5 h-5" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-xs font-semibold text-[#64748B]">Staff Salaries</div>
              <div className="text-base font-extrabold text-[#0F172A] mt-1">Payroll &amp; Payouts</div>
              <div className="text-[11px] font-semibold text-[#10B981] mt-2">Manage Monthly Salaries →</div>
            </div>
          </Link>

          <Link
            to="/accounts"
            className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-[0_4px_20px_rgba(15,23,42,0.04)] hover:border-[var(--hms-primary-border)] transition-all flex items-start gap-4"
          >
            <div className="h-11 w-11 rounded-full bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
              <ReceiptIndianRupee className="w-5 h-5" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-xs font-semibold text-[#64748B]">Maintenance &amp; Expenses</div>
              <div className="text-xl font-extrabold text-[#0F172A] tabular-nums mt-0.5">
                ₹{Number(todayExpTotal).toLocaleString('en-IN')}
              </div>
              <div className="text-[11px] font-semibold text-[#64748B] mt-2">Today&apos;s Outflow</div>
            </div>
          </Link>

          <Link
            to="/roster"
            className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-[0_4px_20px_rgba(15,23,42,0.04)] hover:border-[var(--hms-primary-border)] transition-all flex items-start gap-4"
          >
            <div className="h-11 w-11 rounded-full bg-[var(--hms-primary-soft)] text-[var(--hms-primary-hover)] flex items-center justify-center shrink-0">
              <CalendarClock className="w-5 h-5" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-xs font-semibold text-[#64748B]">Available Nurses</div>
              <div className="text-2xl font-extrabold text-[#0F172A] tabular-nums mt-0.5">
                {animFreeNurses} <span className="text-sm font-semibold text-slate-400">/ {totalNurses} Free</span>
              </div>
              <div className="text-[11px] font-semibold text-[#64748B] mt-2">{assignedNurses} Assigned</div>
            </div>
          </Link>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-[0_4px_20px_rgba(15,23,42,0.04)]">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-sm font-bold text-[#0F172A]">Today&apos;s Summary Breakdown</h2>
              <Link to="/accounts" className="text-xs font-bold text-[var(--hms-primary-hover)] hover:underline">
                Open Accounts →
              </Link>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl bg-[var(--hms-primary-soft)]/60 border border-slate-200/80 p-3.5">
                <div className="text-[11px] font-semibold text-[#64748B]">OP Fees</div>
                <div className="text-lg font-extrabold text-[var(--hms-primary-hover)] tabular-nums mt-1">
                  ₹{todayOpFees.toLocaleString('en-IN')}
                </div>
              </div>
              <div className="rounded-xl bg-[var(--hms-primary-soft)]/60 border border-slate-200/80 p-3.5">
                <div className="text-[11px] font-semibold text-[#64748B]">IP Bills</div>
                <div className="text-lg font-extrabold text-[#10B981] tabular-nums mt-1">
                  ₹{todayIpBills.toLocaleString('en-IN')}
                </div>
              </div>
              <div className="rounded-xl bg-[var(--hms-primary-soft)]/60 border border-slate-200/80 p-3.5">
                <div className="text-[11px] font-semibold text-[#64748B]">Pharmacy &amp; Lab</div>
                <div className="text-lg font-extrabold text-amber-600 tabular-nums mt-1">
                  ₹{todayPharmBills.toLocaleString('en-IN')}
                </div>
              </div>
              <div className="rounded-xl bg-[var(--hms-primary-soft)]/60 border border-slate-200/80 p-3.5">
                <div className="text-[11px] font-semibold text-[#64748B]">Expenses</div>
                <div className="text-lg font-extrabold text-rose-600 tabular-nums mt-1">
                  ₹{todayExpTotal.toLocaleString('en-IN')}
                </div>
              </div>
            </div>
          </div>

          <div className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-[0_4px_20px_rgba(15,23,42,0.04)]">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-sm font-bold text-[#0F172A]">Station &amp; Floor Nurse Coverage</h2>
              <Link to="/roster" className="text-xs font-bold text-[var(--hms-primary-hover)] hover:underline">
                Manage Roster →
              </Link>
            </div>
            <div className="divide-y divide-slate-100">
              {stationSummary.map((st) => {
                const covered = st.count > 0;
                return (
                  <Link
                    key={st.label}
                    to="/roster"
                    className="py-2.5 flex items-center justify-between text-xs hover:bg-[var(--hms-primary-soft)]/50 px-1.5 rounded-lg"
                  >
                    <div className="flex items-center gap-2.5">
                      <span className={`w-2 h-2 rounded-full ${covered ? 'bg-[#10B981]' : 'bg-amber-500'}`} />
                      <span className="font-semibold text-[#0F172A]">{st.label}</span>
                    </div>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold tabular-nums ${
                        covered
                          ? 'bg-emerald-50 text-[#10B981] border border-emerald-200'
                          : 'bg-amber-50 text-amber-700 border border-amber-200'
                      }`}
                    >
                      {st.count} Assigned
                    </span>
                  </Link>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ADMIN FULL HOSPITAL OVERVIEW DASHBOARD
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Link
          to="/op"
          className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-[0_4px_20px_rgba(15,23,42,0.04)] hover:border-[var(--hms-primary-border)] transition-all flex items-start gap-4"
        >
          <div className="h-11 w-11 rounded-full bg-[var(--hms-primary-soft)] text-[var(--hms-primary)] flex items-center justify-center shrink-0">
            <Stethoscope className="w-5 h-5" strokeWidth={1.85} />
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-xs font-semibold text-[#64748B]">Today&apos;s OP Tokens</div>
            <div className="text-2xl font-extrabold text-[#0F172A] tabular-nums mt-0.5">{animOp}</div>
            <div className="flex flex-wrap items-center gap-1.5 mt-2">
              <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-50 text-amber-700 border border-amber-200 tabular-nums">
                {waitingOps} Waiting
              </span>
              <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-[#10B981] border border-emerald-200 tabular-nums">
                {completedOps} Completed
              </span>
            </div>
          </div>
        </Link>

        <Link
          to="/ip-rooms"
          className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-[0_4px_20px_rgba(15,23,42,0.04)] hover:border-[var(--hms-primary-border)] transition-all flex items-start gap-4"
        >
          <div className="h-11 w-11 rounded-full bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
            <BedDouble className="w-5 h-5" strokeWidth={1.85} />
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-xs font-semibold text-[#64748B]">Active IP Beds</div>
            <div className="text-2xl font-extrabold text-[#0F172A] tabular-nums mt-0.5">
              {animIp} <span className="text-sm font-semibold text-slate-400">/ {totalRooms} Beds</span>
            </div>
            <div className="mt-2.5 w-full h-1.5 rounded-full bg-[var(--hms-primary-soft)] overflow-hidden">
              <div
                className="h-full rounded-full bg-[var(--hms-primary)] transition-all duration-500"
                style={{ width: `${occupancyPct}%` }}
              />
            </div>
          </div>
        </Link>

        <Link
          to="/roster"
          className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-[0_4px_20px_rgba(15,23,42,0.04)] hover:border-emerald-200 transition-all flex items-start gap-4"
        >
          <div className="h-11 w-11 rounded-full bg-emerald-50 text-[#10B981] flex items-center justify-center shrink-0">
            <Users className="w-5 h-5" strokeWidth={1.85} />
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-xs font-semibold text-[#64748B]">Available Nurses</div>
            <div className="text-2xl font-extrabold text-[#0F172A] tabular-nums mt-0.5">
              {animFreeNurses} <span className="text-sm font-semibold text-slate-400">/ {totalNurses} Free</span>
            </div>
            <div className="text-[11px] font-semibold text-[#64748B] mt-2 tabular-nums">
              {assignedNurses} Assigned on Duty
            </div>
          </div>
        </Link>

        <Link
          to="/accounts"
          className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-[0_4px_20px_rgba(15,23,42,0.04)] hover:border-[var(--hms-primary-border)] transition-all flex items-start gap-4"
        >
          <div className="h-11 w-11 rounded-full bg-[var(--hms-primary-soft)] text-[var(--hms-primary-hover)] flex items-center justify-center shrink-0">
            <WalletCards className="w-5 h-5" strokeWidth={1.85} />
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-xs font-semibold text-[#64748B]">Today&apos;s Net Balance</div>
            <div className="text-xl font-extrabold text-[#0F172A] tabular-nums mt-0.5 truncate">
              ₹{Number(animNet).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </div>
            <div className="text-[11px] font-semibold text-[#64748B] mt-2 tabular-nums truncate">
              In: ₹{Number(todayIncome).toLocaleString('en-IN')} • Out: ₹{Number(todayExpTotal).toLocaleString('en-IN')}
            </div>
          </div>
        </Link>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 bg-white border border-slate-200/80 rounded-2xl p-5 shadow-[0_4px_20px_rgba(15,23,42,0.04)] flex flex-col justify-between">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-bold text-[#0F172A]">Today&apos;s Summary Breakdown</h2>
              <p className="text-xs text-[#64748B]">Exact daily totals across hospital counters</p>
            </div>
            <Link to="/accounts" className="inline-flex items-center gap-1 text-xs font-bold text-[var(--hms-primary-hover)] hover:underline">
              Finance &amp; Users <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="rounded-xl bg-[var(--hms-primary-soft)]/60 border border-slate-200/80 p-3.5">
              <div className="text-[11px] font-semibold text-[#64748B]">OP Fees</div>
              <div className="text-lg font-extrabold text-[var(--hms-primary-hover)] tabular-nums mt-1">
                ₹{todayOpFees.toLocaleString('en-IN')}
              </div>
            </div>
            <div className="rounded-xl bg-[var(--hms-primary-soft)]/60 border border-slate-200/80 p-3.5">
              <div className="text-[11px] font-semibold text-[#64748B]">IP Bills</div>
              <div className="text-lg font-extrabold text-[#10B981] tabular-nums mt-1">
                ₹{todayIpBills.toLocaleString('en-IN')}
              </div>
            </div>
            <div className="rounded-xl bg-[var(--hms-primary-soft)]/60 border border-slate-200/80 p-3.5">
              <div className="text-[11px] font-semibold text-[#64748B]">Pharmacy &amp; Lab</div>
              <div className="text-lg font-extrabold text-amber-600 tabular-nums mt-1">
                ₹{todayPharmBills.toLocaleString('en-IN')}
              </div>
            </div>
            <div className="rounded-xl bg-[var(--hms-primary-soft)]/60 border border-slate-200/80 p-3.5">
              <div className="text-[11px] font-semibold text-[#64748B]">Expenses</div>
              <div className="text-lg font-extrabold text-rose-600 tabular-nums mt-1">
                ₹{todayExpTotal.toLocaleString('en-IN')}
              </div>
            </div>
          </div>
        </div>

        <div className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-[0_4px_20px_rgba(15,23,42,0.04)] flex flex-col justify-between">
          <h2 className="text-sm font-bold text-[#0F172A] mb-3">Quick Alerts &amp; Pending Actions</h2>
          <div className="space-y-2">
            <Link
              to="/cash-counter"
              className="flex items-center justify-between px-3 py-2.5 rounded-xl bg-[var(--hms-primary-soft)]/60 hover:bg-[var(--hms-primary-soft)] border border-slate-200/80 transition-colors text-xs"
            >
              <span className="inline-flex items-center gap-2 font-semibold text-[#0F172A]">
                <ReceiptIndianRupee className={`w-4 h-4 ${pendingBills.length > 0 ? 'text-amber-600' : 'text-[#10B981]'}`} />
                Cash Counter Pending Bills
              </span>
              <span className={`font-bold tabular-nums ${pendingBills.length > 0 ? 'text-amber-700' : 'text-[#10B981]'}`}>
                {pendingBills.length > 0 ? `${pendingBills.length} Pending →` : '0 Pending'}
              </span>
            </Link>

            <Link
              to="/pharmacy?tab=stock"
              className="flex items-center justify-between px-3 py-2.5 rounded-xl bg-[var(--hms-primary-soft)]/60 hover:bg-rose-50/70 border border-slate-200/80 transition-colors text-xs"
            >
              <span className="inline-flex items-center gap-2 font-semibold text-[#0F172A]">
                <Pill className={`w-4 h-4 ${lowStockCount > 0 ? 'text-rose-600' : 'text-[#10B981]'}`} />
                Low Stock Medicines
              </span>
              <span className={`font-bold tabular-nums ${lowStockCount > 0 ? 'text-rose-600' : 'text-[#10B981]'}`}>
                {lowStockCount > 0 ? `${lowStockCount} Low → Refill` : 'All Stocked'}
              </span>
            </Link>

            <Link
              to="/roster"
              className="flex items-center justify-between px-3 py-2.5 rounded-xl bg-[var(--hms-primary-soft)]/60 hover:bg-[var(--hms-primary-soft)] border border-slate-200/80 transition-colors text-xs"
            >
              <span className="inline-flex items-center gap-2 font-semibold text-[#0F172A]">
                {nursesOnLeaveCount > 0 ? (
                  <UserCheck className="w-4 h-4 text-amber-600" />
                ) : (
                  <CheckCircle2 className="w-4 h-4 text-[#10B981]" />
                )}
                Nurses on Leave Today
              </span>
              <span className={`font-bold tabular-nums ${nursesOnLeaveCount > 0 ? 'text-amber-700' : 'text-[#64748B]'}`}>
                {nursesOnLeaveCount}
              </span>
            </Link>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-[0_4px_20px_rgba(15,23,42,0.04)] flex flex-col justify-between">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-bold text-[#0F172A]">Today&apos;s OP Queue (Top 5)</h2>
            <Link to="/op" className="inline-flex items-center gap-1 text-xs font-bold text-[var(--hms-primary-hover)] hover:underline">
              View All <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.75} />
            </Link>
          </div>

          {topFiveOps.length === 0 ? (
            <div className="py-8 text-center text-xs text-[#64748B]">No OP tokens generated yet today.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="text-[11px] uppercase text-[#64748B] border-b border-slate-200/80">
                  <tr>
                    <th className="py-2 pr-3 font-semibold">Token #</th>
                    <th className="py-2 pr-3 font-semibold">Patient</th>
                    <th className="py-2 pr-3 font-semibold">Doctor</th>
                    <th className="py-2 text-right font-semibold">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {topFiveOps.map((op) => {
                    const isDone = op.status === 'Completed' || op.status === 'Consulted';
                    return (
                      <tr key={op.id} className="hover:bg-[var(--hms-primary-soft)]/40">
                        <td className="py-2.5 pr-3 font-mono font-bold text-[var(--hms-primary-hover)] tabular-nums">
                          {op.dailyTokenSeq || 1}
                        </td>
                        <td className="py-2.5 pr-3 font-semibold text-[#0F172A]">{op.patientName}</td>
                        <td className="py-2.5 pr-3 text-[#64748B] truncate max-w-[140px]">{op.doctorName}</td>
                        <td className="py-2.5 text-right">
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              isDone
                                ? 'bg-emerald-50 text-[#10B981] border border-emerald-200'
                                : 'bg-amber-50 text-amber-700 border border-amber-200'
                            }`}
                          >
                            {isDone ? 'Completed' : 'Waiting'}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-[0_4px_20px_rgba(15,23,42,0.04)] flex flex-col justify-between">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-bold text-[#0F172A]">Station &amp; Floor Nurse Coverage</h2>
            <Link to="/roster" className="inline-flex items-center gap-1 text-xs font-bold text-[var(--hms-primary-hover)] hover:underline">
              Manage Roster <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.75} />
            </Link>
          </div>

          <div className="divide-y divide-slate-100">
            {stationSummary.map((st) => {
              const covered = st.count > 0;
              return (
                <Link
                  key={st.label}
                  to="/roster"
                  className="py-2.5 flex items-center justify-between text-xs hover:bg-[var(--hms-primary-soft)]/50 px-1.5 rounded-lg transition-colors"
                >
                  <div className="flex items-center gap-2.5">
                    <span className={`w-2 h-2 rounded-full ${covered ? 'bg-[#10B981]' : 'bg-amber-500'}`} />
                    <span className="font-semibold text-[#0F172A]">{st.label}</span>
                    <span className="text-[11px] text-[#64748B]">• {st.target}</span>
                  </div>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold tabular-nums ${
                      covered
                        ? 'bg-emerald-50 text-[#10B981] border border-emerald-200'
                        : 'bg-amber-50 text-amber-700 border border-amber-200'
                    }`}
                  >
                    {covered ? `${st.count} Assigned` : '0 Assigned'}
                  </span>
                </Link>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
