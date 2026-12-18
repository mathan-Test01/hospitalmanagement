import { HMS_THEMES, useTheme } from '../context/ThemeContext';

export default function ThemeSwitcher({ compact = false }) {
  const { theme, setTheme } = useTheme();

  return (
    <div
      className="inline-flex items-center gap-1 rounded-full bg-slate-100/90 border border-slate-200 p-1"
      role="group"
      aria-label="Color Theme"
    >
      {HMS_THEMES.map((t) => {
        const active = theme === t.id;
        return (
          <button
            key={t.id}
            type="button"
            onClick={() => setTheme(t.id)}
            title={t.label}
            className={`inline-flex items-center gap-1.5 rounded-full text-[11px] font-bold cursor-pointer transition-all ${
              compact ? 'px-2 py-1' : 'px-2.5 py-1'
            } ${
              active
                ? 'bg-white text-slate-900 shadow-xs border border-slate-200/80'
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            <span
              className="w-2 h-2 rounded-full shrink-0"
              style={{ backgroundColor: t.dot }}
            />
            <span className={compact ? 'hidden sm:inline' : ''}>{t.label}</span>
          </button>
        );
      })}
    </div>
  );
}
