import React, { useState } from 'react';
import { Clock, Copy, Check, Trash2, Keyboard, ArrowUpRight } from 'lucide-react';

export interface HistoryItem {
  id: string;
  expression: string;
  result: string;
  rawResult: number;
  angleMode: 'DEG' | 'RAD';
  timestamp: number;
}

interface HistoryPanelProps {
  history: HistoryItem[];
  onSelectResult: (item: HistoryItem) => void;
  onSelectExpression: (item: HistoryItem) => void;
  onClearHistory: () => void;
  onInsertConstant: (symbol: string) => void;
}

const KEYBOARD_SHORTCUTS = [
  { key: '0 – 9, .', action: 'Digits & decimal' },
  { key: '+, -, *, /', action: 'Arithmetic operators' },
  { key: 'Enter / =', action: 'Evaluate expression' },
  { key: 'Backspace', action: 'Delete last token' },
  { key: 'Escape', action: 'Clear all (AC)' },
  { key: '( , )', action: 'Parentheses' },
  { key: '^', action: 'Power (xʸ)' },
  { key: '% / !', action: 'Percent / Factorial' },
];

const QUICK_CONSTANTS = [
  { symbol: 'π', name: 'Pi', value: '3.14159265359' },
  { symbol: 'e', name: "Euler's Number", value: '2.71828182846' },
  { symbol: '1.61803398875', name: 'Golden Ratio (φ)', value: '1.61803398875' },
  { symbol: '1.41421356237', name: 'Square Root of 2', value: '1.41421356237' },
];

export const HistoryPanel: React.FC<HistoryPanelProps> = ({
  history,
  onSelectResult,
  onSelectExpression,
  onClearHistory,
  onInsertConstant,
}) => {
  const [activeTab, setActiveTab] = useState<'history' | 'reference'>('history');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const handleCopyItem = async (e: React.MouseEvent, item: HistoryItem) => {
    e.stopPropagation();
    try {
      await navigator.clipboard.writeText(item.result.replace(/,/g, ''));
      setCopiedId(item.id);
      setTimeout(() => setCopiedId(null), 1500);
    } catch {
      // Ignore clipboard restrictions
    }
  };

  return (
    <div className="flex flex-col h-full rounded-2xl bg-white/90 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
      {/* Tab Bar */}
      <div className="flex items-center justify-between gap-2 px-4 py-3 border-b border-slate-200 dark:border-slate-800">
        <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800/80">
          <button
            type="button"
            onClick={() => setActiveTab('history')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              activeTab === 'history'
                ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            <Clock className="w-3.5 h-3.5" />
            <span>History</span>
            {history.length > 0 && (
              <span className="font-mono-tabular text-[11px] opacity-75">({history.length})</span>
            )}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('reference')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              activeTab === 'reference'
                ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            <Keyboard className="w-3.5 h-3.5" />
            <span>Keys & Constants</span>
          </button>
        </div>

        {activeTab === 'history' && history.length > 0 && (
          <button
            type="button"
            onClick={onClearHistory}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            title="Clear all history"
            aria-label="Clear calculation history"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Clear</span>
          </button>
        )}
      </div>

      {/* Content Area */}
      <div className="flex-1 overflow-y-auto scrollbar-thin p-4">
        {activeTab === 'history' ? (
          history.length === 0 ? (
            <div className="h-full min-h-[240px] flex flex-col items-center justify-center text-center px-4">
              <div className="w-11 h-11 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-400 dark:text-slate-500 mb-3">
                <Clock className="w-5 h-5" />
              </div>
              <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                No calculations yet
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 max-w-[220px]">
                Completed calculations appear here. Click any entry to reuse its result or formula.
              </p>
            </div>
          ) : (
            <ul className="space-y-2.5">
              {history.map((item) => (
                <li
                  key={item.id}
                  className="group rounded-xl p-3 bg-slate-50/90 dark:bg-slate-800/50 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200/80 dark:border-slate-700/60 transition-colors"
                >
                  <div className="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => onSelectExpression(item)}
                      className="text-left text-xs font-mono-tabular text-slate-500 dark:text-slate-400 hover:text-blue-600 dark:hover:text-blue-400 transition-colors break-all cursor-pointer"
                      title="Click to reload expression"
                    >
                      {item.expression} =
                    </button>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={(e) => handleCopyItem(e, item)}
                        className="p-1 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-white dark:hover:bg-slate-700 transition-colors cursor-pointer"
                        title="Copy result"
                        aria-label="Copy result"
                      >
                        {copiedId === item.id ? (
                          <Check className="w-3.5 h-3.5 text-emerald-500" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>
                  </div>
                  <div className="mt-1.5 flex items-baseline justify-between gap-2">
                    <span className="text-[11px] text-slate-400 dark:text-slate-500 font-mono-tabular">
                      {item.angleMode}
                    </span>
                    <button
                      type="button"
                      onClick={() => onSelectResult(item)}
                      className="flex items-center gap-1 font-mono-tabular text-base font-bold text-slate-900 dark:text-slate-100 hover:text-blue-600 dark:hover:text-blue-400 transition-colors cursor-pointer text-right break-all"
                      title="Click to insert result into calculator"
                    >
                      <span>{item.result}</span>
                      <ArrowUpRight className="w-3.5 h-3.5 opacity-0 group-hover:opacity-100 transition-opacity shrink-0" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )
        ) : (
          <div className="space-y-6">
            <div>
              <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400 tracking-wide mb-2.5">
                Quick Constants (Click to Insert)
              </h3>
              <div className="grid grid-cols-1 gap-2">
                {QUICK_CONSTANTS.map((c) => (
                  <button
                    key={c.name}
                    type="button"
                    onClick={() => onInsertConstant(c.symbol)}
                    className="flex items-center justify-between px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 hover:bg-blue-50 dark:hover:bg-blue-950/40 border border-slate-200/80 dark:border-slate-700/60 text-left transition-colors cursor-pointer"
                  >
                    <div>
                      <div className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                        {c.name}
                      </div>
                      <div className="text-[11px] font-mono-tabular text-slate-500 dark:text-slate-400">
                        {c.value}
                      </div>
                    </div>
                    <span className="font-mono-tabular text-sm font-bold text-blue-600 dark:text-blue-400">
                      {c.symbol === 'π' || c.symbol === 'e' ? c.symbol : 'Insert'}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400 tracking-wide mb-2.5">
                Keyboard Shortcuts
              </h3>
              <div className="divide-y divide-slate-200/80 dark:divide-slate-800 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 overflow-hidden">
                {KEYBOARD_SHORTCUTS.map((sc) => (
                  <div
                    key={sc.key}
                    className="flex items-center justify-between px-3 py-2 text-xs"
                  >
                    <span className="text-slate-600 dark:text-slate-300">{sc.action}</span>
                    <kbd className="font-mono-tabular px-2 py-0.5 rounded bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 text-[11px] font-semibold">
                      {sc.key}
                    </kbd>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
