export function SubRouteLogo({ className = "h-9 w-9" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 40 40" fill="none" aria-hidden="true">
      <rect width="40" height="40" rx="12" fill="url(#sr-bg)" />
      <path
        d="M12 20.5c0-4.4 3.2-7.5 8-7.5 3.4 0 5.7 1.5 6.8 3.8"
        stroke="#042F2E"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      <path
        d="M28 19.5c0 4.4-3.2 7.5-8 7.5-3.4 0-5.7-1.5-6.8-3.8"
        stroke="#042F2E"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      <circle cx="12.2" cy="20.4" r="2.1" fill="#042F2E" />
      <circle cx="27.8" cy="19.6" r="2.1" fill="#042F2E" />
      <path d="M20 12.5v15" stroke="#042F2E" strokeWidth="2.2" strokeLinecap="round" />
      <defs>
        <linearGradient id="sr-bg" x1="6" y1="2" x2="36" y2="38" gradientUnits="userSpaceOnUse">
          <stop stopColor="#5EEAD4" />
          <stop offset="1" stopColor="#2DD4BF" />
        </linearGradient>
      </defs>
    </svg>
  );
}
