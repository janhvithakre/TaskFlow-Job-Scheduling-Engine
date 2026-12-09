import React from 'react';

interface TaskFlowLogoProps {
  compact?: boolean;
  className?: string;
}

export const TaskFlowLogo: React.FC<TaskFlowLogoProps> = ({ compact = false, className = '' }) => {
  return (
    <div className={`flex items-center gap-2.5 select-none ${className}`}>
      <svg
        width="32"
        height="32"
        viewBox="0 0 32 32"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect width="32" height="32" rx="8" fill="url(#tf-bg)" />
        <rect x="0.5" y="0.5" width="31" height="31" rx="7.5" stroke="#38BDF8" strokeOpacity="0.35" />
        {/* Structured task queue bars & execution flow chevron */}
        <rect x="7" y="8.5" width="11" height="2.75" rx="1.375" fill="#E0F2FE" />
        <rect x="7" y="14.5" width="8.5" height="2.75" rx="1.375" fill="#38BDF8" />
        <rect x="7" y="20.5" width="6" height="2.75" rx="1.375" fill="#60A5FA" />
        <path
          d="M19.5 11.5L24.5 16L19.5 20.5"
          stroke="#22D3EE"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <defs>
          <linearGradient id="tf-bg" x1="0" y1="0" x2="32" y2="32" gradientUnits="userSpaceOnUse">
            <stop stopColor="#1D4ED8" />
            <stop offset="1" stopColor="#0E2954" />
          </linearGradient>
        </defs>
      </svg>
      {!compact && (
        <span className="font-display text-[17px] font-bold tracking-tight text-white whitespace-nowrap">
          TaskFlow
        </span>
      )}
    </div>
  );
};
