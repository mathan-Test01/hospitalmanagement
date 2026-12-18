import { useEffect, useState } from 'react';
import { AlertTriangle, Plus, Pill, Search, X, Pencil, Trash2, CheckCircle2 } from 'lucide-react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { SkeletonTable } from '../components/SkeletonLoader';
import { EmptyState } from '../components/EmptyState';
import { Modal } from '../components/Modal';
import { Toast } from '../components/Toast';

const CATEGORIES = [
  'Tablet',
  'Capsule',
  'Syrup',
  'Injection',
  'Antibiotic',
  'Ointment',
  'Drops',
  'Surgical / Other',
];

export default function PharmacyPage() {
  const { user } = useAuth();
  const canManageFull = ['Admin', 'Manager', 'Pharmacy'].includes(user?.role);
  const canRestock = canManageFull || user?.role === 'Manager';
  const [medicines, setMedicines] = useState([]);
  const [loading, setLoading] = useState(true);

  const [searchTerm, setSearchTerm] = useState('');
  const [stockFilter, setStockFilter] = useState('All'); // All | Low Stock | In Stock
  const [toast, setToast] = useState('');

  const [showAddMed, setShowAddMed] = useState(false);
  const [editMed, setEditMed] = useState(null);
  const [restockMed, setRestockMed] = useState(null);
  const [restockQty, setRestockQty] = useState('50');

  const [medForm, setMedForm] = useState({
    name: '',
    batchNo: '',
    category: 'Tablet',
    expiryDate: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10),
    unitPrice: '',
    stockQuantity: '',
    lowStockThreshold: 10,
  });

  const showSuccess = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3500);
  };

  const loadData = async () => {
    try {
      const mRes = await api.get('/medicines');
      setMedicines(Array.isArray(mRes.data) ? mRes.data : []);
    } catch {
      setMedicines([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const filteredMedicines = medicines.filter((m) => {
    const q = searchTerm.trim().toLowerCase();
    const matchesSearch =
      !q ||
      m.name.toLowerCase().includes(q) ||
      (m.batchNo || '').toLowerCase().includes(q) ||
      (m.category || '').toLowerCase().includes(q);

    const isLow = m.stockQuantity <= m.lowStockThreshold;
    const matchesStock =
      stockFilter === 'All' ||
      (stockFilter === 'Low Stock' && isLow) ||
      (stockFilter === 'In Stock' && !isLow);

    return matchesSearch && matchesStock;
  });

  const openAddModal = () => {
    setMedForm({
      name: '',
      batchNo: '',
      category: 'Tablet',
      expiryDate: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10),
      unitPrice: '',
      stockQuantity: '',
      lowStockThreshold: 10,
    });
    setShowAddMed(true);
  };

  const handleAddMedicine = async (e) => {
    e.preventDefault();
    try {
      await api.post('/medicines', {
        name: medForm.name,
        batchNo: medForm.batchNo,
        category: medForm.category,
        expiryDate: medForm.expiryDate,
        unitPrice: Number(medForm.unitPrice),
        stockQuantity: Number(medForm.stockQuantity),
        lowStockThreshold: Number(medForm.lowStockThreshold) || 10,
      });
      setShowAddMed(false);
      await loadData();
      showSuccess(`Added "${medForm.name}" to Pharmacy Stock.`);
    } catch (err) {
      alert(err.response?.data?.message || 'Unable to add medicine.');
    }
  };

  const openEditModal = (m) => {
    setEditMed(m);
    setMedForm({
      name: m.name,
      batchNo: m.batchNo,
      category: m.category || 'Tablet',
      expiryDate: m.expiryDate ? new Date(m.expiryDate).toISOString().slice(0, 10) : '2027-12-31',
      unitPrice: String(m.unitPrice),
      stockQuantity: String(m.stockQuantity),
      lowStockThreshold: m.lowStockThreshold || 10,
    });
  };

  const handleUpdateMedicine = async (e) => {
    e.preventDefault();
    try {
      await api.put(`/medicines/${editMed.id}`, {
        name: medForm.name,
        batchNo: medForm.batchNo,
        category: medForm.category,
        expiryDate: medForm.expiryDate,
        unitPrice: Number(medForm.unitPrice),
        stockQuantity: Number(medForm.stockQuantity),
        lowStockThreshold: Number(medForm.lowStockThreshold) || 10,
      });
      setEditMed(null);
      await loadData();
      showSuccess(`Updated "${medForm.name}".`);
    } catch (err) {
      alert(err.response?.data?.message || 'Unable to update medicine.');
    }
  };

  const handleDeleteMedicine = async (m) => {
    if (!confirm(`Delete "${m.name}" from inventory?`)) return;
    try {
      await api.delete(`/medicines/${m.id}`);
      await loadData();
      showSuccess(`Deleted "${m.name}".`);
    } catch (err) {
      alert(err.response?.data?.message || 'Unable to delete medicine.');
    }
  };

  const handleRestockSubmit = async (e) => {
    e.preventDefault();
    const qty = Number(restockQty);
    if (!qty || qty <= 0) return;
    try {
      await api.put(`/medicines/${restockMed.id}/stock`, { addQuantity: qty });
      const medName = restockMed.name;
      setRestockMed(null);
      await loadData();
      showSuccess(`Restocked +${qty} units of "${medName}".`);
    } catch (err) {
      alert(err.response?.data?.message || 'Unable to restock medicine.');
    }
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#1E293B]">Pharmacy &amp; Medicine Stock</h1>
          <p className="text-sm text-slate-500">Inventory tracking, low-stock alerts &amp; prescription dispensing</p>
        </div>
        <div className="flex gap-2">
          {canManageFull && (
            <button
              onClick={openAddModal}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl btn-gold text-sm cursor-pointer"
            >
              <Plus className="w-4 h-4" /> Add Stock Item
            </button>
          )}
        </div>
      </div>

      {/* Top-Right Floating Success Toast */}
      <Toast message={toast} onClose={() => setToast('')} />

      {/* Instant Search Bar & Stock Filter Pills */}
      <div className="bg-white rounded-2xl p-3.5 border border-slate-200/80 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-[var(--hms-secondary)] absolute left-3.5 top-3" />
          <input
            type="text"
            placeholder="Search by medicine name, batch no, or category..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-9 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[var(--hms-secondary)] text-sm"
          />
          {searchTerm && (
            <button
              type="button"
              onClick={() => setSearchTerm('')}
              className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-700 cursor-pointer"
              title="Clear search"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          {['All', 'Low Stock', 'In Stock'].map((pill) => (
            <button
              key={pill}
              type="button"
              onClick={() => setStockFilter(pill)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                stockFilter === pill
                  ? 'bg-[var(--hms-primary)] text-white'
                  : 'bg-[var(--hms-primary-soft)]/60 text-[var(--hms-primary)] hover:bg-[var(--hms-primary-soft)]'
              }`}
            >
              {pill}
            </button>
          ))}
        </div>
      </div>

      {/* Medicine Stock Table */}
      {loading && medicines.length === 0 ? (
        <SkeletonTable rows={6} cols={6} />
      ) : (
      <div className="card-elevated overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="bg-[var(--hms-primary-soft)] text-[var(--hms-primary-text)] text-xs uppercase font-bold tracking-wider border-b border-[#E2E8F0]">
            <tr>
              <th className="px-4 py-3.5">Medicine</th>
              <th className="px-4 py-3.5">Batch / Category</th>
              <th className="px-4 py-3.5">Expiry</th>
              <th className="px-4 py-3.5">Unit Price</th>
              <th className="px-4 py-3.5">Stock</th>
              <th className="px-4 py-3.5 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filteredMedicines.length === 0 ? (
              <tr>
                <td colSpan={6}>
                  <EmptyState
                    icon={Pill}
                    title="No medicines found"
                    subtitle="Try adjusting your search or filter, or add a new medicine stock item."
                  />
                </td>
              </tr>
            ) : (
              filteredMedicines.map((m) => {
                const isLow = m.stockQuantity <= m.lowStockThreshold;
                return (
                  <tr key={m.id} className={isLow ? 'bg-rose-50/40 hover:bg-rose-50/70 transition-colors' : 'hover:bg-slate-50/70 transition-colors'}>
                    <td className="px-4 py-3.5 font-semibold text-[#1E293B]">
                      <div className="flex items-center gap-2">
                        <Pill className="w-4 h-4 text-[var(--hms-primary)] shrink-0" />
                        <span>{m.name}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      <span className="font-semibold">{m.batchNo}</span> • {m.category}
                    </td>
                    <td className="px-4 py-3 text-xs">{new Date(m.expiryDate).toLocaleDateString()}</td>
                    <td className="px-4 py-3 font-medium tabular-nums">₹{Number(m.unitPrice).toFixed(2)}</td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold tabular-nums border ${
                          isLow
                            ? 'bg-rose-50 text-rose-800 border-rose-200'
                            : 'bg-emerald-50 text-emerald-800 border-emerald-200'
                        }`}
                      >
                        <span className={`w-1.5 h-1.5 rounded-full ${isLow ? 'bg-rose-500' : 'bg-emerald-500'}`} />
                        {isLow && <AlertTriangle className="w-3 h-3" />}
                        {m.stockQuantity} units {isLow ? '(Low)' : ''}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      {canRestock && (
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <button
                            onClick={() => {
                              setRestockMed(m);
                              setRestockQty('50');
                            }}
                            className="px-2.5 py-1 rounded-lg bg-[var(--hms-primary-soft)] text-[var(--hms-primary)] text-xs font-semibold hover:bg-[var(--hms-primary-tint)] cursor-pointer"
                          >
                            + Restock
                          </button>
                          {canManageFull && (
                            <>
                              <button
                                onClick={() => openEditModal(m)}
                                className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
                                title="Edit Medicine"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={() => handleDeleteMedicine(m)}
                                className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 cursor-pointer"
                                title="Delete Medicine"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </>
                          )}
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
      )}

      {/* + Add Stock Item Modal */}
      {showAddMed && (
        <Modal maxWidth="max-w-lg">
          <form onSubmit={handleAddMedicine} className="space-y-3">
            <h2 className="text-lg font-bold text-[#1E293B]">Add Stock Item</h2>
            <div>
              <label className="block text-xs font-semibold text-slate-500 mb-1">Medicine Name *</label>
              <input
                required
                placeholder="e.g. Paracetamol 500mg"
                value={medForm.name}
                onChange={(e) => setMedForm({ ...medForm, name: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1">Batch Number</label>
                <input
                  required
                  placeholder="e.g. B-102"
                  value={medForm.batchNo}
                  onChange={(e) => setMedForm({ ...medForm, batchNo: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1">Category</label>
                <select
                  value={medForm.category}
                  onChange={(e) => setMedForm({ ...medForm, category: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                >
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1">Expiry Date</label>
                <input
                  type="date"
                  required
                  value={medForm.expiryDate}
                  onChange={(e) => setMedForm({ ...medForm, expiryDate: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1">Unit Price (₹)</label>
                <input
                  type="number"
                  step="0.01"
                  required
                  placeholder="15.00"
                  value={medForm.unitPrice}
                  onChange={(e) => setMedForm({ ...medForm, unitPrice: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1">Initial Stock (Units)</label>
                <input
                  type="number"
                  required
                  placeholder="100"
                  value={medForm.stockQuantity}
                  onChange={(e) => setMedForm({ ...medForm, stockQuantity: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1">Low-Stock Threshold</label>
                <input
                  type="number"
                  required
                  value={medForm.lowStockThreshold}
                  onChange={(e) => setMedForm({ ...medForm, lowStockThreshold: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowAddMed(false)} className="px-4 py-2 rounded-xl text-sm text-slate-600 cursor-pointer">
                Cancel
              </button>
              <button type="submit" className="px-4 py-2 rounded-xl btn-lavender text-sm cursor-pointer">
                Save Medicine
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* Edit Medicine Modal */}
      {editMed && (
        <Modal maxWidth="max-w-lg">
          <form onSubmit={handleUpdateMedicine} className="space-y-3">
            <h2 className="text-lg font-bold text-[#1E293B]">Edit Medicine</h2>
            <input
              required
              placeholder="Medicine Name"
              value={medForm.name}
              onChange={(e) => setMedForm({ ...medForm, name: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
            <div className="grid grid-cols-2 gap-3">
              <input
                required
                placeholder="Batch Number"
                value={medForm.batchNo}
                onChange={(e) => setMedForm({ ...medForm, batchNo: e.target.value })}
                className="px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
              <select
                value={medForm.category}
                onChange={(e) => setMedForm({ ...medForm, category: e.target.value })}
                className="px-3 py-2 rounded-xl border border-slate-200 text-sm"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
              <input
                type="date"
                required
                value={medForm.expiryDate}
                onChange={(e) => setMedForm({ ...medForm, expiryDate: e.target.value })}
                className="px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
              <input
                type="number"
                step="0.01"
                required
                placeholder="Unit Price (₹)"
                value={medForm.unitPrice}
                onChange={(e) => setMedForm({ ...medForm, unitPrice: e.target.value })}
                className="px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
              <input
                type="number"
                required
                placeholder="Stock Quantity"
                value={medForm.stockQuantity}
                onChange={(e) => setMedForm({ ...medForm, stockQuantity: e.target.value })}
                className="px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
              <input
                type="number"
                required
                placeholder="Low-Stock Threshold"
                value={medForm.lowStockThreshold}
                onChange={(e) => setMedForm({ ...medForm, lowStockThreshold: e.target.value })}
                className="px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setEditMed(null)} className="px-4 py-2 rounded-xl text-sm text-slate-600 cursor-pointer">
                Cancel
              </button>
              <button type="submit" className="px-4 py-2 rounded-xl btn-gold font-bold text-sm cursor-pointer">
                Save Changes
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* Restock Modal */}
      {restockMed && (
        <Modal maxWidth="max-w-sm">
          <form onSubmit={handleRestockSubmit} className="space-y-3">
            <h2 className="text-base font-bold text-[#1E293B]">Restock — {restockMed.name}</h2>
            <p className="text-xs text-slate-500">Current Stock: {restockMed.stockQuantity} units</p>
            <input
              type="number"
              min="1"
              required
              placeholder="Quantity to add"
              value={restockQty}
              onChange={(e) => setRestockQty(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setRestockMed(null)} className="px-4 py-2 rounded-xl text-sm text-slate-600 cursor-pointer">
                Cancel
              </button>
              <button type="submit" className="px-4 py-2 rounded-xl bg-[var(--hms-primary)] text-white font-bold text-sm cursor-pointer">
                Add Stock
              </button>
            </div>
          </form>
        </Modal>
      )}

    </div>
  );
}
