import { useState } from 'react';
import { Wallet, Banknote, Ambulance, UsersRound } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import AccountsPage from './AccountsPage';
import SalariesPage from './SalariesPage';
import AmbulancePage from './AmbulancePage';
import UsersPage from './UsersPage';

export default function FinanceHubPage({ defaultTab = 'accounts' }) {
  const { user } = useAuth();
  const canManageUsers = ['Admin', 'Manager'].includes(user?.role);
  const canViewUsers = ['Admin', 'Manager', 'Accountant'].includes(user?.role);
  const [activeTab, setActiveTab] = useState(
    defaultTab === 'users' && !canViewUsers ? 'accounts' : defaultTab === 'billing' ? 'accounts' : defaultTab
  );

  const tabs = [
    { key: 'accounts', label: 'Daily Accounts & Expenses', icon: Wallet },
    { key: 'salaries', label: 'Staff Salary Payroll', icon: Banknote },
    { key: 'ambulance', label: 'Ambulance Log', icon: Ambulance },
    ...(canViewUsers ? [{ key: 'users', label: canManageUsers ? 'Staff & Users' : 'Staff Details', icon: UsersRound }] : []),
  ];

  return (
    <div className="space-y-5">
      <div className="inline-flex flex-wrap gap-1 bg-slate-100 p-1 rounded-xl border border-slate-200">
        {tabs.map((t) => {
          const Icon = t.icon;
          const active = activeTab === t.key;
          return (
            <button
              key={t.key}
              type="button"
              onClick={() => setActiveTab(t.key)}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold cursor-pointer transition-all ${
                active
                  ? 'bg-[var(--hms-primary)] text-white shadow-xs'
                  : 'text-[#64748B] hover:text-[#0F172A]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" strokeWidth={1.75} />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {activeTab === 'accounts' && <AccountsPage />}
      {activeTab === 'salaries' && <SalariesPage />}
      {activeTab === 'ambulance' && <AmbulancePage />}
      {activeTab === 'users' && canViewUsers && <UsersPage />}
    </div>
  );
}
