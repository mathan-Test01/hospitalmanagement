import { useEffect, useState } from 'react';
import { Pill, ReceiptIndianRupee, Clock } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import api from '../api/client';
import MedicineSalesPage from './MedicineSalesPage';
import PharmacyRecentBillsPage from './PharmacyRecentBillsPage';
import PharmacyPage from './PharmacyPage';

export default function PharmacyHubPage({ defaultTab }) {
  const { user } = useAuth();
  const canSell = ['Admin', 'Manager', 'Pharmacy'].includes(user?.role);
  const initial = defaultTab === 'stock' || !canSell ? 'stock' : defaultTab === 'recent' ? 'recent' : 'pos';
  const [activeTab, setActiveTab] = useState(initial);
  const [activeBillCount, setActiveBillCount] = useState(0);

  useEffect(() => {
    if (!canSell) return;
    const fetchActiveCount = () => {
      api
        .get('/billing/invoices')
        .then((res) => {
          const all = Array.isArray(res.data?.items) ? res.data.items : [];
          const count = all.filter(
            (b) => b.category === 'Medicine' && b.fulfillmentStatus !== 'Completed'
          ).length;
          setActiveBillCount(count);
        })
        .catch(() => {});
    };
    fetchActiveCount();
    const timer = setInterval(fetchActiveCount, 12000);
    return () => clearInterval(timer);
  }, [canSell]);

  return (
    <div className="space-y-5">
      {canSell && (
        <div className="inline-flex flex-wrap gap-1 rounded-xl bg-slate-100 border border-slate-200 p-1">
          <button
            type="button"
            onClick={() => setActiveTab('pos')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
              activeTab === 'pos'
                ? 'bg-[var(--hms-primary)] text-white shadow-xs'
                : 'text-[#64748B] hover:text-[#0F172A]'
            }`}
          >
            <ReceiptIndianRupee className="w-3.5 h-3.5" strokeWidth={1.75} />
            Medicine Billing (POS)
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('recent')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
              activeTab === 'recent'
                ? 'bg-[var(--hms-primary)] text-white shadow-xs'
                : 'text-[#64748B] hover:text-[#0F172A]'
            }`}
          >
            <Clock className="w-3.5 h-3.5" strokeWidth={1.75} />
            <span>Recent Bills</span>
            {activeBillCount > 0 && (
              <span
                className={`px-1.5 py-0.5 rounded-full text-[10px] font-extrabold tabular-nums ${
                  activeTab === 'recent' ? 'bg-white/20 text-white' : 'bg-orange-100 text-[#F97316]'
                }`}
              >
                {activeBillCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('stock')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
              activeTab === 'stock'
                ? 'bg-[var(--hms-primary)] text-white shadow-xs'
                : 'text-[#64748B] hover:text-[#0F172A]'
            }`}
          >
            <Pill className="w-3.5 h-3.5" strokeWidth={1.75} />
            Stock &amp; Inventory
          </button>
        </div>
      )}

      {activeTab === 'pos' && canSell ? (
        <MedicineSalesPage onViewRecentBills={() => setActiveTab('recent')} />
      ) : activeTab === 'recent' && canSell ? (
        <PharmacyRecentBillsPage onActiveCountChange={setActiveBillCount} />
      ) : (
        <PharmacyPage />
      )}
    </div>
  );
}
