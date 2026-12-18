export function EmptyState({ icon: Icon, title, subtitle, action }) {
  return (
    <div className="py-10 px-4 flex flex-col items-center justify-center text-center">
      <div className="h-11 w-11 rounded-full bg-[var(--hms-primary-soft)] border border-slate-200/80 text-[var(--hms-primary)] flex items-center justify-center mb-3">
        {Icon && <Icon className="w-5 h-5" strokeWidth={1.75} />}
      </div>
      <div className="text-sm font-bold text-[#0F172A]">{title}</div>
      {subtitle && <p className="text-xs text-[#64748B] mt-1 max-w-xs">{subtitle}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
