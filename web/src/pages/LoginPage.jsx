import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Cross, Mail, Lock, Eye, EyeOff, AlertCircle, Loader2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { APP_FULL_NAME } from '../config/appConfig';
import ThemeSwitcher from '../components/ThemeSwitcher';

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [forgotNotice, setForgotNotice] = useState('');
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [nowTime, setNowTime] = useState(() =>
    new Date().toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: true,
    })
  );

  useEffect(() => {
    const timer = setInterval(() => {
      setNowTime(
        new Date().toLocaleTimeString('en-US', {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
          hour12: true,
        })
      );
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setForgotNotice('');
    setIsLoading(true);
    try {
      const loggedInUser = await login(username.trim(), password);
      if (loggedInUser.role === 'Pharmacy' || loggedInUser.role === 'Medical') navigate('/pharmacy');
      else if (loggedInUser.role === 'Nurse') navigate('/ip-rooms');
      else if (loggedInUser.role === 'CashCounter') navigate('/cash-counter');
      else if (loggedInUser.role === 'Accountant') navigate('/accounts');
      else navigate('/');
    } catch (err) {
      setError(err.response?.data?.message || 'Login failed. Check credentials.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[var(--hms-bg)] flex flex-col items-center justify-center p-4 md:p-8 overflow-hidden relative font-sans">
      {/* Subtle Clinical Dot Matrix */}
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none"
        style={{
          backgroundImage: 'radial-gradient(#CBD5E1 1px, transparent 1px)',
          backgroundSize: '24px 24px',
          opacity: 0.45,
        }}
      />

      {/* Soft Ambient Glows */}
      <div
        aria-hidden="true"
        className="w-[500px] h-[500px] rounded-full blur-[120px] absolute -top-32 -left-32 pointer-events-none"
        style={{ background: 'var(--hms-glow)' }}
      />
      <div
        aria-hidden="true"
        className="w-[450px] h-[450px] rounded-full blur-[120px] absolute -bottom-32 -right-32 pointer-events-none"
        style={{ background: 'var(--hms-glow)' }}
      />

      {/* Top-Right Theme Switcher */}
      <div className="relative z-10 w-full max-w-5xl flex justify-end mb-3">
        <ThemeSwitcher />
      </div>

      {/* Centered Dual-Pane Container */}
      <div className="max-w-5xl w-full bg-white/95 backdrop-blur-md rounded-[32px] p-3.5 border border-slate-200/80 shadow-[0_24px_60px_-12px_rgba(15,23,42,0.08)] grid grid-cols-1 md:grid-cols-12 min-h-[560px] relative z-10 animate-login-enter">
        {/* Left Pane: Light Airy Medical Glass & ECG Artwork */}
        <div
          className="md:col-span-5 hidden md:flex rounded-[26px] p-8 relative overflow-hidden flex-col justify-between h-full border border-slate-100"
          style={{
            background:
              'linear-gradient(155deg, var(--hms-grad-from) 0%, var(--hms-grad-via) 48%, var(--hms-grad-to) 100%)',
          }}
        >
          {/* Real-Time Top Bar */}
          <div className="relative z-10 flex items-center justify-between">
            <div className="bg-white/80 backdrop-blur-md border border-white rounded-full px-3 py-1.5 text-[11px] font-semibold text-slate-800 flex items-center gap-2 shadow-xs">
              <span className="animate-pulse bg-emerald-500 w-2 h-2 rounded-full shadow-[0_0_8px_rgba(16,185,129,0.7)]" />
              <span className="tabular-nums">Live System • {nowTime}</span>
            </div>
          </div>

          {/* 3D Glass & Animated Heartbeat Centerpiece */}
          <div className="relative z-10 flex-1 flex items-center justify-center my-4">
            <div
              aria-hidden="true"
              className="animate-orbit-slow absolute w-56 h-56 rounded-full border border-white/50 border-dashed"
            />
            <div
              aria-hidden="true"
              style={{ animationDirection: 'reverse', animationDuration: '28s' }}
              className="animate-orbit-slow absolute w-40 h-40 rounded-full border border-white/60"
            />

            <div
              aria-hidden="true"
              className="animate-float-glass absolute top-6 right-8 w-12 h-6 rounded-full bg-white/50 backdrop-blur-md border border-white/70 shadow-sm -rotate-12"
            />
            <div
              aria-hidden="true"
              style={{ animationDelay: '1.5s' }}
              className="animate-float-glass absolute bottom-10 left-6 w-9 h-9 rounded-2xl bg-white/55 backdrop-blur-md border border-white/70 flex items-center justify-center shadow-sm text-[var(--hms-primary)]"
            >
              <Cross className="w-4 h-4" strokeWidth={2.5} />
            </div>

            {/* Luminous Frosted Medical Cross Centerpiece */}
            <div className="relative w-28 h-28 rounded-[28px] bg-white/70 backdrop-blur-xl border border-white shadow-[0_18px_40px_rgba(15,23,42,0.10)] flex items-center justify-center">
              <div
                className="w-16 h-5 rounded-full shadow-xs"
                style={{ backgroundColor: 'var(--hms-primary)' }}
              />
              <div
                className="absolute w-5 h-16 rounded-full shadow-xs"
                style={{ backgroundColor: 'var(--hms-primary)' }}
              />
            </div>

            {/* Continuous Glowing ECG Heartbeat Line */}
            <svg
              viewBox="0 0 400 70"
              fill="none"
              className="absolute bottom-0 inset-x-0 w-full h-14 pointer-events-none"
              aria-hidden="true"
            >
              <path
                d="M0 38 H110 L128 20 L146 54 L166 10 L186 48 L202 38 H400"
                stroke="rgba(255,255,255,0.45)"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M0 38 H110 L128 20 L146 54 L166 10 L186 48 L202 38 H400"
                stroke="#FFFFFF"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="animate-ecg-draw"
              />
            </svg>
          </div>

          {/* Footer Text */}
          <div className="relative z-10 text-white drop-shadow-xs">
            <div className="uppercase tracking-wider font-semibold text-white/90 text-xs">
              HOSPITAL MANAGEMENT
            </div>
            <div className="font-extrabold text-3xl tracking-tight">
              SYSTEM
            </div>
            <p className="text-white/95 text-xs font-medium mt-1.5 max-w-xs">
              Smart healthcare, seamless operations. All departments in one place.
            </p>
          </div>
        </div>

        {/* Right Pane: Pristine White Authentication Workspace */}
        <div className="md:col-span-7 flex flex-col justify-center bg-white rounded-[26px] md:rounded-l-none px-6 py-8 md:px-12 h-full">
          <div className="w-full max-w-md mx-auto">
            <div
              className="w-11 h-11 rounded-2xl flex items-center justify-center border mb-5"
              style={{
                backgroundColor: 'var(--hms-primary-soft)',
                color: 'var(--hms-primary)',
                borderColor: 'var(--hms-primary-border)',
              }}
            >
              <Cross className="w-5 h-5" strokeWidth={2.2} />
            </div>
            <h1 className="font-bold text-3xl text-slate-900 tracking-tight">Welcome Back</h1>
            <p className="text-slate-500 text-sm mt-1 mb-6">
              Sign in to access your hospital workspace
            </p>

            {error && (
              <div className="mb-4 flex items-center gap-2 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {forgotNotice && (
              <div
                className="mb-4 p-3 rounded-xl border text-xs font-medium"
                style={{
                  backgroundColor: 'var(--hms-primary-soft)',
                  borderColor: 'var(--hms-primary-border)',
                  color: 'var(--hms-primary-text)',
                }}
              >
                {forgotNotice}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                  Email / Username
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    required
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="username@hospital.com"
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 text-slate-900 bg-white font-medium text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                  Password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full pl-10 pr-10 py-2.5 rounded-xl border border-slate-200 text-slate-900 bg-white font-medium text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between text-xs pt-0.5">
                <label className="inline-flex items-center gap-2 text-slate-600 font-medium cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="w-4 h-4 rounded border-slate-300 cursor-pointer"
                  />
                  Remember me
                </label>
                <button
                  type="button"
                  onClick={() =>
                    setForgotNotice('Please contact your Hospital System Admin to reset your password.')
                  }
                  className="font-semibold cursor-pointer hover:underline"
                  style={{ color: 'var(--hms-primary-text)' }}
                >
                  Forgot Password?
                </button>
              </div>

              <button
                type="submit"
                disabled={isLoading}
                className="w-full btn-gold py-3.5 rounded-xl text-sm transition-all duration-200 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-65"
              >
                {isLoading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Signing In...
                  </>
                ) : (
                  'Sign In'
                )}
              </button>
            </form>

            <p className="mt-7 text-center text-xs font-medium text-slate-400">
              {APP_FULL_NAME} • Secure Access
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
