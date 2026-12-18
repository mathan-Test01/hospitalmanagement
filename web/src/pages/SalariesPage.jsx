import { useEffect, useState } from 'react';
import { Banknote, CheckCircle2, Save } from 'lucide-react';
import api from '../api/client';
import { Toast } from '../components/Toast';
import { useAuth } from '../context/AuthContext';

export default function SalariesPage() {
  const { user } = useAuth();
  const canEditFixedSalary = user?.role === 'Admin' || user?.role === 'Accountant';
  const [selectedMonth, setSelectedMonth] = useState(new Date().toISOString().slice(0, 7));
  const [staffList, setStaffList] = useState([]);
  const [salaryEdits, setSalaryEdits] = useState({});
  const [toast, setToast] = useState('');

  const showSuccess = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3500);
  };

  const loadSalaries = async () => {
    const { data } = await api.get(`/salaries?month=${selectedMonth}`);
    const list = Array.isArray(data) ? data : [];
    setStaffList(list);
    const map = {};
    list.forEach((s) => {
      map[s.userId] = String(s.fixedMonthlySalary || '');
    });
    setSalaryEdits(map);
  };

  useEffect(() => {
    loadSalaries();
  }, [selectedMonth]);

  const handleSaveFixed = async (userId, fullName) => {
    const val = Number(salaryEdits[userId] || 0);
    await api.put(`/salaries/${userId}`, { fixedMonthlySalary: val });
    await loadSalaries();
    showSuccess(`Saved fixed monthly salary (₹${val}) for ${fullName}.`);
  };

  const handlePaySalary = async (s) => {
    if (!confirm(`Mark ${selectedMonth} salary (₹${s.fixedMonthlySalary}) as Paid for ${s.fullName}?`)) return;
    try {
      await api.post(`/salaries/${s.userId}/pay`, {
        yearMonth: selectedMonth,
        paymentMode: 'Bank Transfer',
      });
      await loadSalaries();
      showSuccess(`Paid ₹${s.fixedMonthlySalary} to ${s.fullName} & recorded in Expenses.`);
    } catch (err) {
      alert(err.response?.data?.message || 'Unable to process salary payment.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#1E293B]">Fixed Staff Salary &amp; Monthly Payout</h1>
          <p className="text-sm text-slate-500">
            Configure fixed monthly salaries &amp; mark monthly payouts (auto-synced to Monthly Expenses)
          </p>
        </div>
        <div className="flex items-center gap-2 bg-white px-3 py-2 rounded-xl border border-slate-200 text-xs">
          <Banknote className="w-4 h-4 text-[var(--hms-primary)]" />
          <span className="font-semibold text-slate-500">Month / Year:</span>
          <input
            type="month"
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(e.target.value)}
            className="focus:outline-none font-bold"
          />
        </div>
      </div>

      <Toast message={toast} onClose={() => setToast('')} />

      <div className="card-elevated overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="bg-[var(--hms-primary-soft)] text-[var(--hms-primary-text)] text-xs uppercase font-bold tracking-wider border-b border-[#E2E8F0]">
            <tr>
              <th className="px-4 py-3.5">Staff ID</th>
              <th className="px-4 py-3.5">Name &amp; Role</th>
              <th className="px-4 py-3.5">Fixed Monthly Salary (₹)</th>
              <th className="px-4 py-3.5">Status ({selectedMonth})</th>
              <th className="px-4 py-3.5 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {staffList.map((s) => (
              <tr key={s.userId} className="hover:bg-slate-50/70 transition-colors">
                <td className="px-4 py-3.5">
                  <span className="px-2.5 py-1 rounded-lg bg-[var(--hms-primary-soft)] text-[var(--hms-primary-text)] font-mono text-xs font-bold">
                    {s.staffCode}
                  </span>
                </td>
                <td className="px-4 py-3">
                  <div className="font-semibold text-[#1E293B]">{s.fullName}</div>
                  <div className="text-xs text-[var(--hms-primary)] font-semibold">{s.role}</div>
                </td>
                <td className="px-4 py-3">
                  {canEditFixedSalary ? (
                    <div className="inline-flex items-center gap-1.5">
                      <input
                        type="number"
                        min="0"
                        placeholder="0"
                        value={salaryEdits[s.userId] ?? ''}
                        onChange={(e) => setSalaryEdits({ ...salaryEdits, [s.userId]: e.target.value })}
                        className="w-28 px-2.5 py-1.5 rounded-xl border border-slate-200 text-xs font-bold"
                      />
                      <button
                        type="button"
                        onClick={() => handleSaveFixed(s.userId, s.fullName)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[var(--hms-primary-soft)] hover:bg-[var(--hms-primary-tint)] text-[var(--hms-primary)] text-xs font-bold cursor-pointer"
                      >
                        <Save className="w-3.5 h-3.5" /> Save
                      </button>
                    </div>
                  ) : (
                    <span className="font-bold text-slate-700">₹{Number(s.fixedMonthlySalary || 0).toLocaleString()}</span>
                  )}
                </td>
                <td className="px-4 py-3">
                  {s.isPaid ? (
                    <div>
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-50 text-emerald-800 border border-emerald-200 tabular-nums">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                        Paid (₹{s.paidAmount})
                      </span>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        {new Date(s.paymentDate).toLocaleDateString()}
                      </div>
                    </div>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-amber-50 text-amber-900 border border-amber-200">
                      <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                      Pending
                    </span>
                  )}
                </td>
                <td className="px-4 py-3 text-right">
                  {!s.isPaid && (
                    <button
                      type="button"
                      onClick={() => handlePaySalary(s)}
                      className="px-3 py-1.5 rounded-xl btn-gold font-bold text-xs cursor-pointer"
                    >
                      Pay / Mark Paid
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
