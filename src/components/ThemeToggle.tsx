import React from 'react';
import { Moon, Sun } from 'lucide-react';
import { useTheme } from '../contexts/ThemeContext';

interface ThemeToggleProps {
  variant?: 'header' | 'surface' | 'compact';
  className?: string;
}

export const ThemeToggle: React.FC<ThemeToggleProps> = ({
  variant = 'header',
  className = '',
}) => {
  const { isDark, toggleTheme } = useTheme();

  const label = isDark ? 'Mode Terang' : 'Mode Gelap';

  const styleByVariant: Record<'header' | 'surface' | 'compact', string> = {
    header:
      'min-h-[38px] px-2.5 sm:px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white border border-white/20 dark:bg-blue-950/75 dark:hover:bg-blue-900/85 dark:border-sky-400/45 dark:text-sky-100',
    surface:
      'min-h-[40px] px-3 py-2 rounded-xl bg-white/95 hover:bg-sky-50 text-[#0B3D70] border border-sky-200 shadow-sm dark:bg-[#0E2854] dark:hover:bg-[#173F80] dark:border-[#224E94] dark:text-sky-100',
    compact:
      'min-h-[38px] min-w-[38px] px-2.5 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-white border border-white/25 dark:bg-blue-950/75 dark:hover:bg-blue-900/85 dark:border-sky-400/45 dark:text-sky-100',
  };

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={isDark ? 'Beralih ke Mode Terang' : 'Beralih ke Mode Gelap Biru'}
      title={isDark ? 'Aktifkan Mode Terang' : 'Aktifkan Mode Gelap Full Biru'}
      className={`inline-flex items-center justify-center gap-1.5 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${styleByVariant[variant]} ${className}`}
    >
      {isDark ? (
        <Sun className="w-4 h-4 text-amber-300 shrink-0" />
      ) : (
        <Moon
          className={`w-4 h-4 shrink-0 ${
            variant === 'surface' ? 'text-[#0B4A82]' : 'text-sky-300'
          }`}
        />
      )}
      {variant !== 'compact' && (
        <span className={variant === 'header' ? 'hidden md:inline lg:hidden 2xl:inline' : ''}>
          {label}
        </span>
      )}
    </button>
  );
};
