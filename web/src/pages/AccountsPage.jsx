import { useEffect, useState } from 'react';
import { Plus, TrendingUp, TrendingDown, Wallet, Pencil, Trash2, Calendar } from 'lucide-react';
import api from '../api/client';
import { Modal } from '../components/Modal';
import { useAuth } from '../context/AuthContext';
import { SkeletonCards } from '../components/SkeletonLoader';

const EXPENSE_CATEGORIES = [
  'Hospital Maintenance / Repair',
  'Things / Materials Purchase',
  'Worker / Technician Payment',
  'EB Bill (Electricity)',
  'Medical / Lab Supplies',
  'Other Expense',
];

export default function AccountsPage() {
  const { user } = useAuth();
  const canDeleteExpense = user?.role === 'Admin' || user?.role === 'Accountant';
  const todayStr = new Date().toISOString().slice(0, 10);
  const currentMonthStr = todayStr.slice(0, 7);

  const [selectedDate, setSelectedDate] = useState(todayStr);
  const [selectedMonth, setSelectedMonth] = useState(currentMonthStr);

  const [summary, setSummary] = useState(null);
  const [ledger, setLedger] = useState([]);
  const [expenses, setExpenses] = useState([]);
  const [showExpenseModal, setShowExpenseModal] = useState(false);
  const [editExpense, setEditExpense] = useState(null);

  const [expForm, setExpForm] = useState({
    expenseDate: todayStr,
    category: EXPENSE_CATEGORIES[0],
    title: '',
    description: '',
    amount: '',
    vendorName: '',
    paymentMode: 'Cash',
  });

  const loadData = async () => {
    const [sRes, lRes, eRes] = await Promise.all([
      api.get(`/accounts/summary?date=${selectedDate}&month=${selectedMonth}`),
      api.get(`/accounts/ledger?month=${selectedMonth}`),
      api.get(`/accounts/expenses?month=${selectedMonth}`),
    ]);
    setSummary(sRes.data);
    setLedger(Array.isArray(lRes.data) ? lRes.data : []);
    setExpenses(Array.isArray(eRes.data) ? eRes.data : []);
  };

  useEffect(() => {
    loadData();
  }, [selectedDate, selectedMonth]);

  const openAddExpense = () => {
    setEditExpense(null);
    setExpForm({
      expenseDate: selectedDate || todayStr,
      category: EXPENSE_CATEGORIES[0],
      title: '',
      description: '',
      amount: '',
      vendorName: '',
      paymentMode: 'Cash',
    });
    setShowExpenseModal(true);
  };

  const openEditExpense = (ex) => {
    setEditExpense(ex);
    setExpForm({
      expenseDate: new Date(ex.expenseDate).toISOString().slice(0, 10),
      category: ex.category,
      title: ex.title,
      description: ex.description,
      amount: String(ex.amount),
      vendorName: ex.vendorName,
      paymentMode: ex.paymentMode || 'Cash',
    });
    setShowExpenseModal(true);
  };

  const handleSaveExpense = async (e) => {
    e.preventDefault();
    const payload = {
      ...expForm,
      title: expForm.title || expForm.category,
      amount: Number(expForm.amount),
    };
    if (editExpense) {
      await api.put(`/accounts/expenses/${editExpense.id}`, payload);
    } else {
      await api.post('/accounts/expenses', payload);
    }
    setShowExpenseModal(false);
    loadData();
  };

  const handleDeleteExpense = async (id) => {
    if (!confirm('Delete this expense entry?')) return;
    await api.delete(`/accounts/expenses/${id}`);
    loadData();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#1E293B]">Accounts, Maintenance &amp; Expense Ledger</h1>
          <p className="text-sm text-slate-500">
            Daily &amp; Monthly Income vs. Maintenance, EB Bills, Purchases &amp; Salaries
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-1.5 bg-white px-3 py-2 rounded-xl border border-slate-200 text-xs">
            <Calendar className="w-4 h-4 text-[var(--hms-primary)]" />
            <span className="font-semibold text-slate-500">Day:</span>
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="focus:outline-none font-semibold"
            />
          </div>
          <div className="flex items-center gap-1.5 bg-white px-3 py-2 rounded-xl border border-slate-200 text-xs">
            <span className="font-semibold text-slate-500">Month:</span>
            <input
              type="month"
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="focus:outline-none font-semibold"
            />
          </div>
          <button
            onClick={openAddExpense}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl btn-gold text-sm cursor-pointer"
          >
            <Plus className="w-4 h-4" /> Add Expense
          </button>
        </div>
      </div>

      {!summary ? (
        <SkeletonCards count={3} />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="card-elevated p-5 transition-transform duration-200 hover:-translate-y-0.5">
            <div className="flex items-center gap-2 text-emerald-600 text-xs font-bold uppercase">
              <TrendingUp className="w-4 h-4" /> Income ({selectedMonth})
            </div>
            <div className="text-2xl font-extrabold mt-1 tabular-nums">₹{Number(summary.monthIncome).toLocaleString()}</div>
            <div className="text-xs text-slate-500 mt-1 tabular-nums">
              Selected Day ({summary.targetDate}): <strong className="text-emerald-700">₹{Number(summary.todayIncome).toLocaleString()}</strong>
            </div>
          </div>

          <div className="card-elevated p-5 transition-transform duration-200 hover:-translate-y-0.5">
            <div className="flex items-center gap-2 text-rose-600 text-xs font-bold uppercase">
              <TrendingDown className="w-4 h-4" /> Expenses ({selectedMonth})
            </div>
            <div className="text-2xl font-extrabold mt-1 tabular-nums">₹{Number(summary.monthExpense).toLocaleString()}</div>
            <div className="text-xs text-slate-500 mt-1 tabular-nums">
              Selected Day ({summary.targetDate}): <strong className="text-rose-700">₹{Number(summary.todayExpense).toLocaleString()}</strong>
            </div>
          </div>

          <div className="rounded-2xl p-5 bg-gradient-to-br from-[var(--hms-primary-soft)] to-[var(--hms-primary-tint)] border border-slate-200 shadow-sm transition-transform duration-200 hover:-translate-y-0.5">
            <div className="flex items-center gap-2 text-[var(--hms-primary-text)] text-xs font-bold uppercase">
              <Wallet className="w-4 h-4" /> Net Balance ({selectedMonth})
            </div>
            <div className="text-2xl font-extrabold mt-1 tabular-nums">₹{Number(summary.monthNet).toLocaleString()}</div>
            <div className="text-xs text-slate-600 mt-1 tabular-nums">
              Overall Net: <strong>₹{Number(summary.netBalance).toLocaleString()}</strong>
            </div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden">
          <div className="px-5 py-3.5 bg-[var(--hms-primary-soft)]/60 font-bold text-sm text-[var(--hms-primary)]">
            Income Ledger ({selectedMonth})
          </div>
          <div className="divide-y divide-slate-100 max-h-96 overflow-y-auto">
            {ledger.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-400">No income records for {selectedMonth}.</div>
            ) : (
              ledger.map((l) => (
                <div key={l.id} className="px-5 py-3 flex justify-between items-center text-sm">
                  <div>
                    <div className="font-semibold text-[#1E293B]">{l.description}</div>
                    <div className="text-xs text-slate-500">
                      {l.category} • {new Date(l.transactionDate).toLocaleDateString()}
                    </div>
                  </div>
                  <span className="font-bold text-emerald-600">+₹{l.amount}</span>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden">
          <div className="px-5 py-3.5 bg-[var(--hms-primary-soft)] font-bold text-sm text-[var(--hms-primary-text)]">
            Hospital Expenses ({selectedMonth})
          </div>
          <div className="divide-y divide-slate-100 max-h-96 overflow-y-auto">
            {expenses.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-400">No expenses recorded for {selectedMonth}.</div>
            ) : (
              expenses.map((ex) => (
                <div key={ex.id} className="px-5 py-3 flex justify-between items-center gap-2 text-sm">
                  <div className="min-w-0">
                    <div className="font-semibold text-[#1E293B] truncate">{ex.description || ex.title}</div>
                    <div className="text-xs text-slate-500">
                      {ex.category} • Paid to: {ex.vendorName} • {ex.paymentMode || 'Cash'} • {new Date(ex.expenseDate).toLocaleDateString()}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="font-bold text-rose-600">-₹{ex.amount}</span>
                    <button
                      onClick={() => openEditExpense(ex)}
                      className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
                      title="Edit Expense"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    {canDeleteExpense && (
                      <button
                        onClick={() => handleDeleteExpense(ex.id)}
                        className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 cursor-pointer"
                        title="Delete Expense"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {showExpenseModal && (
        <Modal maxWidth="max-w-lg">
          <form onSubmit={handleSaveExpense} className="space-y-3">
            <h2 className="text-lg font-bold text-[#1E293B]">
              {editExpense ? 'Edit Expense Entry' : 'Record Hospital Expense'}
            </h2>
            <select
              value={expForm.category}
              onChange={(e) => setExpForm({ ...expForm, category: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
            >
              {EXPENSE_CATEGORIES.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
            <textarea
              required
              placeholder="Description / Work Details (e.g. 2nd Floor AC repair, TNEB Monthly Bill)"
              value={expForm.description}
              onChange={(e) => setExpForm({ ...expForm, description: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              rows={2}
            />
            <input
              required
              placeholder="Paid To (Vendor / Worker Name)"
              value={expForm.vendorName}
              onChange={(e) => setExpForm({ ...expForm, vendorName: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
            <div className="grid grid-cols-3 gap-2.5">
              <input
                type="number"
                required
                placeholder="Amount (₹)"
                value={expForm.amount}
                onChange={(e) => setExpForm({ ...expForm, amount: e.target.value })}
                className="px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
              <select
                value={expForm.paymentMode}
                onChange={(e) => setExpForm({ ...expForm, paymentMode: e.target.value })}
                className="px-2.5 py-2 rounded-xl border border-slate-200 text-sm"
              >
                <option value="Cash">Cash</option>
                <option value="UPI">UPI</option>
                <option value="Bank Transfer">Bank Transfer</option>
              </select>
              <input
                type="date"
                required
                value={expForm.expenseDate}
                onChange={(e) => setExpForm({ ...expForm, expenseDate: e.target.value })}
                className="px-2.5 py-2 rounded-xl border border-slate-200 text-xs"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowExpenseModal(false)} className="px-4 py-2 rounded-xl text-sm text-slate-600 cursor-pointer">
                Cancel
              </button>
              <button type="submit" className="px-4 py-2 rounded-xl btn-gold font-bold text-sm cursor-pointer">
                {editExpense ? 'Update Expense' : 'Save Expense'}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
