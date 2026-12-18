export default function AppBackground() {
  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 pointer-events-none select-none z-0 overflow-hidden print:hidden"
    >
      {/* Subtle Clinical Dot Matrix */}
      <div
        className="absolute inset-0 opacity-[0.45]"
        style={{
          backgroundImage: 'radial-gradient(#CBD5E1 1px, transparent 1px)',
          backgroundSize: '24px 24px',
        }}
      />

      {/* Soft Ambient Theme Glows */}
      <div
        className="absolute -top-32 -right-32 w-[520px] h-[520px] rounded-full blur-3xl opacity-45"
        style={{ background: 'radial-gradient(circle, var(--hms-glow) 0%, transparent 70%)' }}
      />
      <div
        className="absolute -bottom-32 -left-32 w-[480px] h-[480px] rounded-full blur-3xl opacity-35"
        style={{ background: 'radial-gradient(circle, var(--hms-glow) 0%, transparent 70%)' }}
      />

      {/* Centered Soft Light Caduceus Emblem */}
      <div className="fixed inset-0 flex items-center justify-center pointer-events-none select-none z-0">
        <svg
          viewBox="0 0 240 280"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="w-[340px] md:w-[440px] h-auto opacity-[0.045]"
        >
          <defs>
            <linearGradient id="caduceusGrad" x1="120" y1="16" x2="120" y2="264" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="var(--hms-primary)" />
              <stop offset="100%" stopColor="var(--hms-secondary)" />
            </linearGradient>
          </defs>

          <circle cx="120" cy="34" r="10" fill="url(#caduceusGrad)" />
          <path d="M120 44 V262" stroke="url(#caduceusGrad)" strokeWidth="7" strokeLinecap="round" />
          <path
            d="M114 62 C88 46, 50 42, 24 56 C44 66, 66 70, 92 72 C64 76, 44 82, 32 92 C56 92, 82 88, 114 80 Z"
            fill="url(#caduceusGrad)"
          />
          <path
            d="M126 62 C152 46, 190 42, 216 56 C196 66, 174 70, 148 72 C176 76, 196 82, 208 92 C184 92, 158 88, 126 80 Z"
            fill="url(#caduceusGrad)"
          />
          <path
            d="M92 92 C72 104, 72 126, 120 140 C162 152, 162 178, 120 192 C86 204, 88 224, 120 238"
            stroke="url(#caduceusGrad)"
            strokeWidth="6.5"
            strokeLinecap="round"
          />
          <circle cx="94" cy="91" r="5.5" fill="url(#caduceusGrad)" />
          <path
            d="M148 92 C168 104, 168 126, 120 140 C78 152, 78 178, 120 192 C154 204, 152 224, 120 238"
            stroke="url(#caduceusGrad)"
            strokeWidth="6.5"
            strokeLinecap="round"
          />
          <circle cx="146" cy="91" r="5.5" fill="url(#caduceusGrad)" />
        </svg>
      </div>
    </div>
  );
}
