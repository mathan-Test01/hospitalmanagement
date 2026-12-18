import { useEffect, useState } from 'react';
import { NavLink, Outlet, useNavigate, useLocation } from 'react-router-dom';
import {
  Activity,
  Stethoscope,
  BedDouble,
  Pill,
  ReceiptIndianRupee,
  CalendarClock,
  WalletCards,
  LogOut,
  Menu,
  X,
  Cross,
  Sun,
  Moon,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import api from '../api/client';
import { APP_NAME, APP_FULL_NAME, APP_SUBTITLE } from '../config/appConfig';
import AppBackground from './AppBackground';
import ThemeSwitcher from './ThemeSwitcher';

export default function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [staffCode, setStaffCode] = useState(user?.staffCode || '');

  useEffect(() => {
    if (!staffCode && user) {
      api
        .get('/auth/me')
        .then((res) => {
          if (res.data?.staffCode) setStaffCode(res.data.staffCode);
        })
        .catch(() => {});
    }
  }, [user, staffCode]);

  const navItems = [
    { to: '/', label: 'Dashboard', icon: Activity, roles: ['Admin', 'Manager', 'Doctor', 'Reception'] },
    { to: '/op', label: 'OP & Consultation', icon: Stethoscope, roles: ['Admin', 'Manager', 'Doctor', 'Reception'] },
    { to: '/ip-rooms', label: 'IP & Ward Care', icon: BedDouble, roles: ['Admin', 'Manager', 'Doctor', 'Nurse', 'Reception'] },
    { to: '/cash-counter', label: 'Cash Counter & Lab', icon: ReceiptIndianRupee, roles: ['Admin', 'Manager', 'Reception', 'CashCounter'] },
    { to: '/pharmacy', label: 'Pharmacy', icon: Pill, roles: ['Admin', 'Manager', 'Pharmacy'] },
    { to: '/roster', label: 'Duty Roster', icon: CalendarClock, roles: ['Admin', 'Manager', 'Nurse'] },
    { to: '/accounts', label: user?.role === 'Accountant' ? 'Accounts & Salaries' : 'Finance & Users', icon: WalletCards, roles: ['Admin', 'Manager', 'Accountant'] },
  ];

  const allowedItems = navItems.filter((item) => item.roles.includes(user?.role));
  const currentNav =
    allowedItems.find((i) =>
      i.to === '/'
        ? location.pathname === '/' || location.pathname === '/dashboard'
        : location.pathname.startsWith(i.to)
    ) || allowedItems[0];

  const hour = new Date().getHours();
  const isDayShift = hour >= 8 && hour < 20;
  const displayRole = user?.role === 'Medical' ? 'Pharmacy' : user?.role;

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className="min-h-screen flex bg-[var(--hms-bg)] text-[#0F172A] relative">
      <AppBackground />

      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-slate-900/30 backdrop-blur-sm z-20 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Clean White Floating Sidebar */}
      <aside
        className={`fixed lg:sticky lg:top-3 lg:m-3 lg:h-[calc(100vh-1.5rem)] lg:rounded-2xl inset-y-0 left-0 z-30 w-64 bg-white border border-slate-200/80 shadow-[0_4px_20px_rgba(15,23,42,0.04)] flex flex-col transition-transform duration-200 overflow-hidden ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="px-4 py-4 border-b border-slate-100 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <div
              className="relative h-9 w-9 rounded-xl border flex items-center justify-center"
              style={{
                backgroundColor: 'var(--hms-primary-soft)',
                borderColor: 'var(--hms-primary-border)',
                color: 'var(--hms-primary)',
              }}
            >
              <Cross className="w-[18px] h-[18px]" strokeWidth={2} />
            </div>
            <div>
              <h1 className="font-bold text-sm text-[#0F172A] tracking-tight leading-tight">
                {APP_NAME}
              </h1>
              <p className="text-[11px] text-[#64748B] font-medium">{APP_SUBTITLE}</p>
            </div>
          </div>
          <button onClick={() => setSidebarOpen(false)} className="lg:hidden text-slate-400 hover:text-slate-700">
            <X className="w-5 h-5" strokeWidth={1.75} />
          </button>
        </div>

        <nav className="flex-1 px-2.5 py-3 space-y-1 overflow-y-auto">
          {allowedItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                onClick={() => setSidebarOpen(false)}
                style={({ isActive }) =>
                  isActive
                    ? {
                        backgroundColor: 'var(--hms-primary-soft)',
                        color: 'var(--hms-primary-text)',
                      }
                    : undefined
                }
                className={({ isActive }) =>
                  `relative group flex items-center justify-between px-3 py-2.5 rounded-xl text-[13px] font-semibold transition-all duration-150 ${
                    isActive
                      ? ''
                      : 'text-[#64748B] hover:bg-slate-50 hover:text-[#0F172A]'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        style={isActive ? { color: 'var(--hms-primary)' } : undefined}
                        className={`h-7 w-7 rounded-lg flex items-center justify-center shrink-0 transition-colors ${
                          isActive ? '' : 'text-[#64748B] group-hover:text-[#0F172A]'
                        }`}
                      >
                        <Icon className="w-[18px] h-[18px]" strokeWidth={1.75} />
                      </span>
                      <span className="truncate">{item.label}</span>
                    </div>
                    {isActive && (
                      <span
                        className="h-2 w-2 rounded-full shrink-0"
                        style={{ backgroundColor: 'var(--hms-primary)' }}
                      />
                    )}
                  </>
                )}
              </NavLink>
            );
          })}
        </nav>

        <div className="p-3 border-t border-slate-100 shrink-0">
          <button
            onClick={handleLogout}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold text-rose-600 bg-rose-50 hover:bg-rose-100 border border-rose-200 transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4" strokeWidth={1.75} />
            Logout / Switch Desk
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0 relative z-10">
        {/* Clean White Header Bar */}
        <header className="sticky top-0 z-10 bg-white/90 backdrop-blur-md border-b border-slate-200/80 px-4 lg:px-7 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 rounded-xl text-[#0F172A] hover:bg-slate-100"
            >
              <Menu className="w-5 h-5" strokeWidth={1.75} />
            </button>
            <div className="hidden sm:flex items-center gap-2">
              <span className="font-bold text-sm text-[#0F172A] tracking-tight">
                {currentNav?.label || APP_FULL_NAME}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <ThemeSwitcher compact />

            <div className="hidden md:inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-50 border border-slate-200 text-[11px] font-semibold text-[#64748B]">
              {isDayShift ? (
                <Sun className="w-3.5 h-3.5 text-amber-500" strokeWidth={1.75} />
              ) : (
                <Moon className="w-3.5 h-3.5" style={{ color: 'var(--hms-primary)' }} strokeWidth={1.75} />
              )}
              <span>
                {new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short' })} •{' '}
                {isDayShift ? 'Day Shift' : 'Night Shift'}
              </span>
            </div>

            <div className="flex items-center gap-2 px-3 py-1 rounded-full bg-white border border-slate-200 shadow-xs">
              <span className="text-xs font-bold text-[#0F172A] truncate max-w-[140px]">
                {user?.fullName}
              </span>
              <span
                className="px-2 py-0.5 rounded-full border text-[10px] font-bold"
                style={{
                  backgroundColor: 'var(--hms-primary-soft)',
                  color: 'var(--hms-primary-text)',
                  borderColor: 'var(--hms-primary-border)',
                }}
              >
                {displayRole}
              </span>
              {staffCode && (
                <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200 font-mono text-[10px] font-bold tabular-nums">
                  {staffCode}
                </span>
              )}
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-7 max-w-7xl w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
