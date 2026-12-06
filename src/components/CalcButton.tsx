import React from 'react';

export type KeyVariant = 'num' | 'sci' | 'op' | 'eq' | 'clear';

interface CalcButtonProps {
  label: React.ReactNode;
  onClick: () => void;
  variant?: KeyVariant;
  pressed?: boolean;
  className?: string;
  ariaLabel: string;
  title?: string;
  disabled?: boolean;
}

export const CalcButton: React.FC<CalcButtonProps> = ({
  label,
  onClick,
  variant = 'num',
  pressed = false,
  className = '',
  ariaLabel,
  title,
  disabled = false,
}) => {
  const variantClasses: Record<KeyVariant, string> = {
    num: 'keycap-num text-slate-900 dark:text-slate-100 font-semibold text-lg sm:text-xl',
    sci: 'keycap-sci text-slate-700 dark:text-slate-200 font-medium text-xs sm:text-sm',
    op: 'keycap-op text-slate-950 dark:text-slate-950 font-bold text-xl sm:text-2xl',
    eq: 'keycap-eq text-white font-bold text-xl sm:text-2xl',
    clear: 'keycap-clear text-rose-700 dark:text-rose-200 font-semibold text-sm sm:text-base',
  };

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      data-pressed={pressed ? 'true' : undefined}
      aria-label={ariaLabel}
      title={title ?? ariaLabel}
      className={`keycap-3d flex items-center justify-center rounded-xl min-h-[46px] sm:min-h-[54px] px-2 py-2 cursor-pointer select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-100 dark:focus-visible:ring-offset-slate-950 disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap ${variantClasses[variant]} ${className}`}
    >
      {label}
    </button>
  );
};
