import React, { useEffect, useRef, useState } from 'react';
import { AlertCircle, Check, Copy } from 'lucide-react';
import { AngleMode } from '../utils/calculatorEngine';

interface CalculatorDisplayProps {
  expression: string;
  mainDisplay: string;
  livePreview: string | null;
  error: string | null;
  isResultState: boolean;
  angleMode: AngleMode;
  onToggleAngleMode: () => void;
  memoryValue: number;
  hasMemory: boolean;
  mode: 'basic' | 'scientific';
}

export const CalculatorDisplay: React.FC<CalculatorDisplayProps> = ({
  expression,
  mainDisplay,
  livePreview,
  error,
  isResultState,
  angleMode,
  onToggleAngleMode,
  memoryValue,
  hasMemory,
  mode,
}) => {
  const [copied, setCopied] = useState(false);
  const exprScrollRef = useRef<HTMLDivElement>(null);
  const mainScrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (exprScrollRef.current) {
      exprScrollRef.current.scrollLeft = exprScrollRef.current.scrollWidth;
    }
  }, [expression]);

  useEffect(() => {
    if (mainScrollRef.current) {
      mainScrollRef.current.scrollLeft = mainScrollRef.current.scrollWidth;
    }
  }, [mainDisplay]);

  const handleCopy = async () => {
    const valueToCopy = error ? expression : mainDisplay.replace(/,/g, '');
    if (!valueToCopy) return;
    try {
      await navigator.clipboard.writeText(valueToCopy);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // Clipboard API fallback ignored if restricted
    }
  };

  // Dynamic font size so large numbers never overflow awkwardly
  const len = mainDisplay.length;
  const mainTextSize =
    len > 18
      ? 'text-2xl sm:text-3xl'
      : len > 12
        ? 'text-3xl sm:text-4xl'
        : 'text-4xl sm:text-5xl';

  return (
    <div
      className="relative rounded-2xl p-4 sm:p-5 bg-gradient-to-b from-slate-100 to-slate-200/80 dark:from-[#090E17] dark:to-[#0D1422] border border-slate-300/90 dark:border-slate-800 shadow-[inset_0_2px_6px_rgba(15,23,42,0.08)] dark:shadow-[inset_0_2px_10px_rgba(0,0,0,0.65)] transition-colors duration-200"
      role="region"
      aria-label="Calculator display"
    >
      {/* Top Status & Controls Row (unboxed typographic metadata + interactive angle toggle) */}
      <div className="flex items-center justify-between gap-3 mb-3 pb-2.5 border-b border-slate-200/90 dark:border-slate-800/80">
        <div className="flex items-center gap-3 text-xs font-mono-tabular">
          {mode === 'scientific' ? (
            <button
              type="button"
              onClick={onToggleAngleMode}
              className="px-2 py-1 rounded-md font-semibold tracking-wide bg-white/80 dark:bg-slate-800/90 text-blue-700 dark:text-blue-400 border border-slate-300/80 dark:border-slate-700 hover:bg-white dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              title="Toggle Degrees / Radians"
              aria-label={`Angle unit ${angleMode}. Click to switch.`}
            >
              {angleMode}
            </button>
          ) : (
            <span className="text-slate-500 dark:text-slate-400 font-medium tracking-wide">
              Standard
            </span>
          )}

          {hasMemory && (
            <>
              <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">
                ·
              </span>
              <span
                className="text-amber-700 dark:text-amber-400 font-medium truncate max-w-[130px]"
                title={`Stored in Memory: ${memoryValue}`}
              >
                M = {memoryValue}
              </span>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={handleCopy}
          className="flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-white/80 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          aria-label="Copy display value"
          title="Copy result to clipboard"
        >
          {copied ? (
            <>
              <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              <span className="text-emerald-700 dark:text-emerald-400">Copied</span>
            </>
          ) : (
            <>
              <Copy className="w-3.5 h-3.5" />
              <span>Copy</span>
            </>
          )}
        </button>
      </div>

      {/* Secondary Expression Line */}
      <div
        ref={exprScrollRef}
        className="h-7 flex items-center justify-end overflow-x-auto scrollbar-thin text-right"
      >
        <span className="font-mono-tabular text-sm sm:text-base text-slate-500 dark:text-slate-400 whitespace-nowrap tracking-tight">
          {isResultState && expression ? `${expression} =` : expression || '\u00A0'}
        </span>
      </div>

      {/* Primary Calculation Readout */}
      <div
        ref={mainScrollRef}
        className="mt-1 min-h-[3.25rem] sm:min-h-[3.75rem] flex items-center justify-end overflow-x-auto scrollbar-thin text-right"
        aria-live="polite"
      >
        {error ? (
          <div className="flex items-center justify-end gap-2 text-rose-600 dark:text-rose-400">
            <AlertCircle className="w-5 h-5 shrink-0" aria-hidden="true" />
            <span className="font-mono-tabular text-lg sm:text-xl font-semibold whitespace-nowrap">
              {error}
            </span>
          </div>
        ) : (
          <span
            className={`font-mono-tabular font-bold tracking-tight text-slate-900 dark:text-slate-50 whitespace-nowrap transition-all duration-150 ${mainTextSize}`}
          >
            {mainDisplay}
          </span>
        )}
      </div>

      {/* Live Preview Line (shows evaluated preview while typing) */}
      <div className="mt-1.5 h-5 flex items-center justify-end text-right">
        {!error && !isResultState && livePreview !== null ? (
          <span className="font-mono-tabular text-xs sm:text-sm font-medium text-blue-600 dark:text-blue-400 whitespace-nowrap">
            = {livePreview}
          </span>
        ) : (
          <span className="text-xs text-transparent select-none" aria-hidden="true">
            0
          </span>
        )}
      </div>
    </div>
  );
};
