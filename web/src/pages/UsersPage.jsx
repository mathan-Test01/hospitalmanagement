import { useEffect, useState } from 'react';
import { UserPlus, Pencil, KeyRound, Eye, EyeOff, CheckCircle2 } from 'lucide-react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { SkeletonTable } from '../components/SkeletonLoader';
import { Modal } from '../components/Modal';
import { Toast } from '../components/Toast';

export default function UsersPage() {
  const { user: currentUser } = useAuth();
  const isAdmin = currentUser?.role === 'Admin';
  const canEditUsers = ['Admin', 'Manager'].includes(currentUser?.role);
  const allowedRoles = isAdmin
    ? ['Manager', 'Doctor', 'Nurse', 'Reception', 'CashCounter', 'Pharmacy', 'Accountant', 'Admin']
    : ['Doctor', 'Nurse', 'Reception', 'CashCounter', 'Pharmacy', 'Accountant'];

  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);
  const [editUser, setEditUser] = useState(null);
  const [resetTarget, setResetTarget] = useState(null);
  const [newPassword, setNewPassword] = useState('');
  const [showCreatePwd, setShowCreatePwd] = useState(false);
  const [showResetPwd, setShowResetPwd] = useState(false);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');

  const [form, setForm] = useState({
    fullName: '',
    email: '',
    username: '',
    password: '',
    phone: '',
    roleName: 'Doctor',
    specialization: 'General Medicine',
    qualification: 'MBBS, MD',
    assignedFloor: 'Ground Floor',
    licenseNumber: '',
  });

  const [editForm, setEditForm] = useState({
    fullName: '',
    email: '',
    phone: '',
    roleName: 'Doctor',
    specialization: '',
    qualification: '',
    assignedFloor: 'Ground Floor',
    licenseNumber: '',
  });

  const showSuccess = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3500);
  };

  const loadUsers = async () => {
    try {
      const { data } = await api.get('/users');
      setUsers(Array.isArray(data) ? data : []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadUsers();
  }, []);

  const handleCreate = async (e) => {
    e.preventDefault();
    setError('');
    try {
      const { data } = await api.post('/users', form);
      setShowAdd(false);
      setShowCreatePwd(false);
      setForm({
        fullName: '',
        email: '',
        username: '',
        password: '',
        phone: '',
        roleName: allowedRoles[0],
        specialization: 'General Medicine',
        qualification: 'MBBS, MD',
        assignedFloor: 'Ground Floor',
        licenseNumber: '',
      });
      await loadUsers();
      showSuccess(`Created ${data.fullName} (${data.staffCode}) — Username: ${data.username}`);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to create user.');
    }
  };

  const openEdit = (u) => {
    setEditUser(u);
    const normalizedRole = u.role === 'Medical' ? 'Pharmacy' : u.role;
    setEditForm({
      fullName: u.fullName || '',
      email: u.email || '',
      phone: u.phone || '',
      roleName: normalizedRole || 'Doctor',
      specialization: u.specialization || '',
      qualification: '',
      assignedFloor: u.assignedFloor || '1st Floor',
      licenseNumber: '',
    });
  };

  const handleUpdate = async (e) => {
    e.preventDefault();
    await api.put(`/users/${editUser.id}`, editForm);
    setEditUser(null);
    await loadUsers();
    showSuccess('Staff profile updated.');
  };

  const handleResetPassword = async (e) => {
    e.preventDefault();
    await api.patch(`/users/${resetTarget.id}/reset-password`, { newPassword });
    const name = resetTarget.fullName;
    setResetTarget(null);
    setNewPassword('');
    setShowResetPwd(false);
    showSuccess(`Password reset successfully for ${name}.`);
  };

  const toggleStatus = async (id) => {
    try {
      await api.patch(`/users/${id}/toggle`);
      loadUsers();
    } catch (err) {
      alert(err.response?.data?.message || 'Action not permitted.');
    }
  };

  const canManageTarget = (targetRole) =>
    canEditUsers && (isAdmin || (targetRole !== 'Admin' && targetRole !== 'Manager'));

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#1E293B]">Staff &amp; User Management</h1>
          <p className="text-sm text-slate-500">
            {isAdmin
              ? 'Admin: Create & manage Manager, Doctor, Nurse, Reception, CashCounter, Pharmacy, and Accountant accounts'
              : canEditUsers
              ? 'Manager: Create & manage Doctor, Nurse, Reception, CashCounter, Pharmacy, and Accountant accounts'
              : 'Accountant: Read-only view of staff details & unique IDs for payroll'}
          </p>
        </div>
        {canEditUsers && (
          <button
            onClick={() => {
              setError('');
              setShowCreatePwd(false);
              setForm((f) => ({ ...f, roleName: allowedRoles[0], username: '', password: '' }));
              setShowAdd(true);
            }}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl btn-gold text-sm cursor-pointer"
          >
            <UserPlus className="w-4 h-4" /> Create Staff User
          </button>
        )}
      </div>

      <Toast message={toast} onClose={() => setToast('')} />

      {loading && users.length === 0 ? (
        <SkeletonTable rows={6} cols={6} />
      ) : (
      <div className="card-elevated overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="bg-[var(--hms-primary-soft)] text-[var(--hms-primary-text)] text-xs uppercase font-bold tracking-wider border-b border-[#E2E8F0]">
            <tr>
              <th className="px-4 py-3.5">Staff ID</th>
              <th className="px-4 py-3.5">Name</th>
              <th className="px-4 py-3.5">Username / Email</th>
              <th className="px-4 py-3.5">Role</th>
              <th className="px-4 py-3.5">Assignment</th>
              <th className="px-4 py-3.5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {users.map((u) => (
              <tr key={u.id} className="hover:bg-slate-50/70 transition-colors">
                <td className="px-4 py-3.5">
                  <span className="px-2.5 py-1 rounded-lg bg-[var(--hms-primary-soft)] text-[var(--hms-primary-text)] font-mono text-xs font-bold">
                    {u.staffCode || `STF${100 + u.id}`}
                  </span>
                </td>
                <td className="px-4 py-3 font-semibold text-[#1E293B]">{u.fullName}</td>
                <td className="px-4 py-3 text-xs text-slate-600">{u.username} • {u.email}</td>
                <td className="px-4 py-3">
                  <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[var(--hms-primary-soft)] text-[var(--hms-primary)]">
                    {u.role}
                  </span>
                </td>
                <td className="px-4 py-3 text-xs text-slate-600">
                  {u.doctorCode
                    ? `${u.doctorCode} • ${u.specialization}`
                    : u.role === 'Nurse'
                    ? 'Nursing Staff'
                    : 'Hospital-wide'}
                </td>
                <td className="px-4 py-3 text-right">
                  {canManageTarget(u.role) ? (
                    <div className="inline-flex items-center justify-end gap-1.5">
                      <button
                        onClick={() => openEdit(u)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[var(--hms-primary-soft)] text-[var(--hms-primary)] text-xs font-semibold cursor-pointer"
                      >
                        <Pencil className="w-3 h-3" /> Edit
                      </button>
                      <button
                        onClick={() => {
                          setResetTarget(u);
                          setNewPassword('');
                          setShowResetPwd(false);
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[var(--hms-primary-soft)] text-[var(--hms-primary-text)] text-xs font-semibold cursor-pointer"
                        title="Reset Password"
                      >
                        <KeyRound className="w-3 h-3" /> Reset Pwd
                      </button>
                      <button
                        onClick={() => toggleStatus(u.id)}
                        className={`px-3 py-1 rounded-full text-xs font-bold cursor-pointer ${
                          u.isActive ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-700'
                        }`}
                      >
                        {u.isActive ? 'Active' : 'Disabled'}
                      </button>
                    </div>
                  ) : (
                    <span className="text-xs text-slate-400">{canEditUsers ? 'Protected' : 'Read-only'}</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      )}

      {/* Create User Modal (Manual Username & Password) */}
      {showAdd && (
        <Modal maxWidth="max-w-lg">
          <form onSubmit={handleCreate} className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-[#1E293B]">Create Staff Account</h2>
              <span className="px-2 py-0.5 rounded bg-[var(--hms-primary-soft)] text-[var(--hms-primary)] text-[11px] font-bold">
                Auto Staff ID: STF...
              </span>
            </div>
            {error && (
              <div className="p-2.5 rounded-xl bg-rose-50 text-rose-700 text-xs border border-rose-200">{error}</div>
            )}
            <input
              required
              placeholder="Full Name *"
              value={form.fullName}
              onChange={(e) => setForm({ ...form, fullName: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
            <div>
              <label className="text-xs font-semibold text-slate-500">Role *</label>
              <select
                value={form.roleName}
                onChange={(e) => setForm({ ...form, roleName: e.target.value })}
                className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200 text-sm"
              >
                {allowedRoles.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <input
                required
                placeholder="Manual Username *"
                value={form.username}
                onChange={(e) => setForm({ ...form, username: e.target.value })}
                className="px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
              <div className="relative">
                <input
                  required
                  type={showCreatePwd ? 'text' : 'password'}
                  placeholder="Manual Password *"
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  className="w-full pl-3 pr-9 py-2 rounded-xl border border-slate-200 text-sm"
                />
                <button
                  type="button"
                  onClick={() => setShowCreatePwd((v) => !v)}
                  className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-700 cursor-pointer"
                  title={showCreatePwd ? 'Hide password' : 'Show password'}
                >
                  {showCreatePwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <input
                required
                type="email"
                placeholder="Email *"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
              <input
                placeholder="Phone"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
            </div>
            {form.roleName === 'Doctor' && (
              <div className="grid grid-cols-2 gap-3">
                <input required placeholder="Specialization" value={form.specialization} onChange={(e) => setForm({ ...form, specialization: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-200 text-sm" />
                <input placeholder="Qualification (e.g. MBBS, MD)" value={form.qualification} onChange={(e) => setForm({ ...form, qualification: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-200 text-sm" />
              </div>
            )}
            {form.roleName === 'Nurse' && (
              <input placeholder="License No (optional)" value={form.licenseNumber} onChange={(e) => setForm({ ...form, licenseNumber: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm" />
            )}
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowAdd(false)} className="px-4 py-2 rounded-xl text-sm text-slate-600 cursor-pointer">Cancel</button>
              <button type="submit" className="px-4 py-2 rounded-xl btn-lavender text-sm cursor-pointer">Create User</button>
            </div>
          </form>
        </Modal>
      )}

      {/* Edit User Modal */}
      {editUser && (
        <Modal maxWidth="max-w-lg">
          <form onSubmit={handleUpdate} className="space-y-3">
            <h2 className="text-lg font-bold text-[#1E293B]">
              Edit {editUser.role} — {editUser.staffCode} ({editUser.username})
            </h2>
            <input required placeholder="Full Name" value={editForm.fullName} onChange={(e) => setEditForm({ ...editForm, fullName: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm" />
            <div className="grid grid-cols-2 gap-3">
              <input required type="email" placeholder="Email" value={editForm.email} onChange={(e) => setEditForm({ ...editForm, email: e.target.value })} className="px-3 py-2 rounded-xl border border-[var(--hms-primary-border)] text-sm" />
              <input placeholder="Phone" value={editForm.phone} onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })} className="px-3 py-2 rounded-xl border border-[var(--hms-primary-border)] text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-500 mb-1">Role</label>
              <select
                value={editForm.roleName}
                onChange={(e) => setEditForm({ ...editForm, roleName: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-[var(--hms-primary-border)] text-sm"
              >
                {allowedRoles.map((r) => (
                  <option key={r} value={r}>{r}</option>
                ))}
              </select>
            </div>
            {editForm.roleName === 'Doctor' && (
              <div className="grid grid-cols-2 gap-3">
                <input placeholder="Specialization" value={editForm.specialization} onChange={(e) => setEditForm({ ...editForm, specialization: e.target.value })} className="px-3 py-2 rounded-xl border border-[var(--hms-primary-border)] text-sm" />
                <input placeholder="Qualification" value={editForm.qualification} onChange={(e) => setEditForm({ ...editForm, qualification: e.target.value })} className="px-3 py-2 rounded-xl border border-[var(--hms-primary-border)] text-sm" />
              </div>
            )}
            {editForm.roleName === 'Nurse' && (
              <input placeholder="License No (optional)" value={editForm.licenseNumber} onChange={(e) => setEditForm({ ...editForm, licenseNumber: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-[var(--hms-primary-border)] text-sm" />
            )}
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setEditUser(null)} className="px-4 py-2 rounded-xl text-sm text-slate-600 cursor-pointer">Cancel</button>
              <button type="submit" className="px-4 py-2 rounded-xl btn-gold text-sm cursor-pointer">Save Changes</button>
            </div>
          </form>
        </Modal>
      )}

      {/* Reset Password Modal */}
      {resetTarget && (
        <Modal maxWidth="max-w-sm">
          <form onSubmit={handleResetPassword} className="space-y-3">
            <h2 className="text-base font-bold text-[#1E293B]">
              Reset Password — {resetTarget.fullName} ({resetTarget.staffCode})
            </h2>
            <p className="text-xs text-slate-500">Username: <strong>{resetTarget.username}</strong></p>
            <div className="relative">
              <input
                required
                type={showResetPwd ? 'text' : 'password'}
                placeholder="Enter New Password *"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full pl-3 pr-9 py-2 rounded-xl border border-slate-200 text-sm"
              />
              <button
                type="button"
                onClick={() => setShowResetPwd((v) => !v)}
                className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                {showResetPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setResetTarget(null)} className="px-4 py-2 rounded-xl text-sm text-slate-600 cursor-pointer">Cancel</button>
              <button type="submit" className="px-4 py-2 rounded-xl bg-[var(--hms-primary)] text-white font-bold text-sm cursor-pointer">Update Password</button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
