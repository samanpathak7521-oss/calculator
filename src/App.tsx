import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { MotionConfig, motion, AnimatePresence } from 'motion/react';
import {
  Calculator,
  Delete,
  History,
  Moon,
  Sun,
  X,
} from 'lucide-react';
import { CalcButton, KeyVariant } from './components/CalcButton';
import { CalculatorDisplay } from './components/CalculatorDisplay';
import { HistoryItem, HistoryPanel } from './components/HistoryPanel';
import {
  AngleMode,
  autoCloseParens,
  evaluateExpression,
  formatNumber,
  formatRawNumber,
  FUNCTION_TOKENS_FOR_BACKSPACE,
  toggleSignInExpression,
} from './utils/calculatorEngine';

type CalcMode = 'basic' | 'scientific';

interface KeyConfig {
  id: string;
  label: React.ReactNode;
  ariaLabel: string;
  variant: KeyVariant;
  action: () => void;
  title?: string;
}

const HISTORY_STORAGE_KEY = 'calibra_calc_history_v1';
const THEME_STORAGE_KEY = 'calibra_calc_theme_v1';

export default function App() {
  // Theme state (persisted, respects system preference initially)
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    try {
      const saved = localStorage.getItem(THEME_STORAGE_KEY);
      if (saved === 'light' || saved === 'dark') return saved;
      if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
        return 'dark';
      }
    } catch {
      // Ignore storage access errors
    }
    return 'dark';
  });

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Ignore storage errors
    }
  }, [theme]);

  const [mode, setMode] = useState<CalcMode>('scientific');
  const [angleMode, setAngleMode] = useState<AngleMode>('DEG');
  const [expression, setExpression] = useState<string>('');
  const [displayResult, setDisplayResult] = useState<string>('0');
  const [isResultState, setIsResultState] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [ansValue, setAnsValue] = useState<number>(0);

  // Memory register
  const [memoryValue, setMemoryValue] = useState<number>(0);
  const [hasMemory, setHasMemory] = useState<boolean>(false);

  // History state
  const [history, setHistory] = useState<HistoryItem[]>(() => {
    try {
      const raw = localStorage.getItem(HISTORY_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // Ignore parse errors
    }
    return [];
  });

  useEffect(() => {
    try {
      localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(history.slice(0, 50)));
    } catch {
      // Ignore storage errors
    }
  }, [history]);

  // Mobile/Tablet history drawer visibility
  const [mobileHistoryOpen, setMobileHistoryOpen] = useState(false);

  // Keyboard visual depression tracking
  const [pressedKeyId, setPressedKeyId] = useState<string | null>(null);

  const flashKeyPress = useCallback((id: string) => {
    setPressedKeyId(id);
    setTimeout(() => {
      setPressedKeyId((prev) => (prev === id ? null : prev));
    }, 120);
  }, []);

  // Compute live preview while typing
  const livePreview = useMemo(() => {
    if (!expression || isResultState || error) return null;
    // Skip preview if expression is just a single number with no operators/functions
    if (/^-?\d*\.?\d+$/.test(expression)) return null;
    // Avoid flashing errors while typing incomplete expressions like "2+"
    const evalRes = evaluateExpression(expression, angleMode, ansValue, true);
    if (!evalRes.ok || evalRes.value === null) return null;
    return evalRes.formatted;
  }, [expression, isResultState, error, angleMode, ansValue]);

  const currentNumericValue = useMemo((): number | null => {
    if (error) return null;
    if (isResultState) {
      return ansValue;
    }
    if (!expression) return 0;
    const evalRes = evaluateExpression(expression, angleMode, ansValue, true);
    return evalRes.ok ? evalRes.value : null;
  }, [error, isResultState, ansValue, expression, angleMode]);

  // Input handlers
  const handleClearAll = useCallback(() => {
    setExpression('');
    setDisplayResult('0');
    setIsResultState(false);
    setError(null);
  }, []);

  const handleDigit = useCallback(
    (digit: string) => {
      setError(null);
      if (isResultState) {
        setExpression(digit);
        setDisplayResult(digit);
        setIsResultState(false);
        return;
      }

      setExpression((prev) => {
        // Prevent leading multiple zeros like "00" at start of number token
        const match = prev.match(/(^|[+\-×÷^(])0$/);
        if (match && digit === '0') {
          return prev;
        }
        if (match && digit !== '0') {
          const next = prev.slice(0, -1) + digit;
          setDisplayResult(next);
          return next;
        }
        const next = prev + digit;
        setDisplayResult(next);
        return next;
      });
    },
    [isResultState]
  );

  const handleDecimal = useCallback(() => {
    setError(null);
    if (isResultState) {
      setExpression('0.');
      setDisplayResult('0.');
      setIsResultState(false);
      return;
    }

    setExpression((prev) => {
      // Check current trailing numeric segment for an existing decimal point
      const trailingSegment = prev.split(/[+\-×÷^()!%]/).pop() ?? '';
      if (trailingSegment.includes('.')) {
        return prev;
      }
      const needsLeadingZero =
        prev === '' || /[+\-×÷^(]$/.test(prev);
      const next = needsLeadingZero ? `${prev}0.` : `${prev}.`;
      setDisplayResult(next);
      return next;
    });
  }, [isResultState]);

  const handleOperator = useCallback(
    (op: '+' | '-' | '×' | '÷' | '^') => {
      setError(null);

      if (isResultState) {
        const base = formatRawNumber(ansValue);
        const next = `${base}${op}`;
        setExpression(next);
        setDisplayResult(next);
        setIsResultState(false);
        return;
      }

      setExpression((prev) => {
        if (!prev) {
          // Allow unary minus at start; other operators start from 0
          const next = op === '-' ? '-' : `0${op}`;
          setDisplayResult(next);
          return next;
        }

        // Allow negative exponent or negative factor after ^, ×, ÷, (
        if (op === '-' && /[×÷^(]$/.test(prev)) {
          const next = `${prev}-`;
          setDisplayResult(next);
          return next;
        }

        // Prevent replacing "(" with a binary operator
        if (prev.endsWith('(')) {
          return prev;
        }

        // Replace trailing binary operator if user changes mind
        if (/[+\-×÷^]$/.test(prev)) {
          // If it's e.g. "2×-", don't replace "-" with another op except replacing both or ignoring
          if (prev.length >= 2 && /[×÷^(]-$/.test(prev)) {
            if (op === '-') return prev;
            const next = prev.slice(0, -2) + op;
            setDisplayResult(next);
            return next;
          }
          if (prev === '-') {
            return prev;
          }
          const next = prev.slice(0, -1) + op;
          setDisplayResult(next);
          return next;
        }

        const next = `${prev}${op}`;
        setDisplayResult(next);
        return next;
      });
    },
    [isResultState, ansValue]
  );

  const handlePostfix = useCallback(
    (symbol: '%' | '!') => {
      setError(null);
      if (isResultState) {
        const base = formatRawNumber(ansValue);
        const next = `${base}${symbol}`;
        setExpression(next);
        setDisplayResult(next);
        setIsResultState(false);
        return;
      }

      setExpression((prev) => {
        if (!prev || /[+\-×÷^(]$/.test(prev)) return prev;
        const next = `${prev}${symbol}`;
        setDisplayResult(next);
        return next;
      });
    },
    [isResultState, ansValue]
  );

  const handlePowerSuffix = useCallback(
    (exponent: '2' | '3') => {
      setError(null);
      if (isResultState) {
        const base = ansValue < 0 ? `(${formatRawNumber(ansValue)})` : formatRawNumber(ansValue);
        const next = `${base}^${exponent}`;
        setExpression(next);
        setDisplayResult(next);
        setIsResultState(false);
        return;
      }

      setExpression((prev) => {
        if (!prev) {
          const next = `0^${exponent}`;
          setDisplayResult(next);
          return next;
        }
        if (/[+\-×÷^(]$/.test(prev)) return prev;
        const next = `${prev}^${exponent}`;
        setDisplayResult(next);
        return next;
      });
    },
    [isResultState, ansValue]
  );

  const handleFunctionInsert = useCallback(
    (funcPrefix: string) => {
      setError(null);
      if (isResultState) {
        // Wrap the previous answer seamlessly: e.g. 16 -> √(16)
        const base = formatRawNumber(ansValue);
        const next = `${funcPrefix}${base})`;
        setExpression(next);
        setDisplayResult(next);
        setIsResultState(false);
        return;
      }

      setExpression((prev) => {
        const next = `${prev}${funcPrefix}`;
        setDisplayResult(next);
        return next;
      });
    },
    [isResultState, ansValue]
  );

  const handleReciprocal = useCallback(() => {
    setError(null);
    if (isResultState) {
      const base = ansValue < 0 ? `(${formatRawNumber(ansValue)})` : formatRawNumber(ansValue);
      const next = `1÷${base}`;
      setExpression(next);
      setDisplayResult(next);
      setIsResultState(false);
      return;
    }

    setExpression((prev) => {
      if (!prev) {
        const next = '1÷';
        setDisplayResult(next);
        return next;
      }
      if (/[+\-×÷^(]$/.test(prev)) {
        const next = `${prev}1÷`;
        setDisplayResult(next);
        return next;
      }
      // Wrap trailing token in 1÷token
      const trailingMatch = prev.match(/(\d*\.?\d+|π|e|Ans)$/);
      if (trailingMatch) {
        const tok = trailingMatch[1];
        const next = prev.slice(0, prev.length - tok.length) + `1÷${tok}`;
        setDisplayResult(next);
        return next;
      }
      // If trailing ends with ')', find matching '(' so 2+(3+4) becomes 2+1÷(3+4)
      if (prev.endsWith(')')) {
        let depth = 0;
        let idx = prev.length - 1;
        for (; idx >= 0; idx--) {
          if (prev[idx] === ')') depth++;
          else if (prev[idx] === '(') {
            depth--;
            if (depth === 0) break;
          }
        }
        if (idx >= 0 && depth === 0) {
          const group = prev.slice(idx);
          const next = prev.slice(0, idx) + `1÷${group}`;
          setDisplayResult(next);
          return next;
        }
      }
      const next = `1÷(${prev})`;
      setDisplayResult(next);
      return next;
    });
  }, [isResultState, ansValue]);

  const handleConstantOrParen = useCallback(
    (token: string) => {
      setError(null);
      if (isResultState) {
        const next = token === ')' ? formatRawNumber(ansValue) : token;
        setExpression(next);
        setDisplayResult(next);
        setIsResultState(false);
        return;
      }

      setExpression((prev) => {
        if (token === ')') {
          const openCount = (prev.match(/\(/g) || []).length;
          const closeCount = (prev.match(/\)/g) || []).length;
          if (openCount <= closeCount || /[+\-×÷^(]$/.test(prev)) {
            return prev;
          }
        }
        const next = prev + token;
        setDisplayResult(next);
        return next;
      });
    },
    [isResultState, ansValue]
  );

  const handleToggleSign = useCallback(() => {
    setError(null);
    if (isResultState) {
      const negated = ansValue === 0 ? 0 : -ansValue;
      const raw = formatRawNumber(negated);
      setAnsValue(negated);
      setExpression(raw);
      setDisplayResult(formatNumber(negated));
      return;
    }

    setExpression((prev) => {
      const next = toggleSignInExpression(prev);
      setDisplayResult(next || '0');
      return next;
    });
  }, [isResultState, ansValue]);

  const handleBackspace = useCallback(() => {
    setError(null);
    if (isResultState) {
      setExpression('');
      setDisplayResult('0');
      setIsResultState(false);
      return;
    }

    setExpression((prev) => {
      if (!prev) return '';
      const matchedFunc = FUNCTION_TOKENS_FOR_BACKSPACE.find((fn) => prev.endsWith(fn));
      const next = matchedFunc
        ? prev.slice(0, prev.length - matchedFunc.length)
        : prev.slice(0, -1);
      setDisplayResult(next || '0');
      return next;
    });
  }, [isResultState]);

  const handleEvaluate = useCallback(() => {
    if (!expression && !isResultState) {
      setDisplayResult('0');
      return;
    }

    const exprToEval = isResultState ? formatRawNumber(ansValue) : expression;
    const closedExpr = autoCloseParens(exprToEval);
    const result = evaluateExpression(closedExpr, angleMode, ansValue, true);

    if (!result.ok || result.value === null) {
      setError(result.error ?? 'Error');
      return;
    }

    setError(null);
    setExpression(closedExpr);
    setDisplayResult(result.formatted);
    setAnsValue(result.value);
    setIsResultState(true);

    // Record to history if expression isn't just a bare number repeating itself
    if (closedExpr !== formatRawNumber(result.value) || !isResultState) {
      const item: HistoryItem = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        expression: closedExpr,
        result: result.formatted,
        rawResult: result.value,
        angleMode,
        timestamp: Date.now(),
      };
      setHistory((prev) => [item, ...prev].slice(0, 50));
    }
  }, [expression, isResultState, ansValue, angleMode]);

  // Memory handlers
  const handleMemoryClear = useCallback(() => {
    setMemoryValue(0);
    setHasMemory(false);
  }, []);

  const handleMemoryRecall = useCallback(() => {
    if (!hasMemory) return;
    setError(null);
    const rawMem = formatRawNumber(memoryValue);
    if (isResultState) {
      setExpression(rawMem);
      setDisplayResult(rawMem);
      setIsResultState(false);
    } else {
      setExpression((prev) => {
        const next = prev + rawMem;
        setDisplayResult(next);
        return next;
      });
    }
  }, [hasMemory, memoryValue, isResultState]);

  const handleMemoryAdd = useCallback(() => {
    if (currentNumericValue === null) return;
    setMemoryValue((prev) => prev + currentNumericValue);
    setHasMemory(true);
  }, [currentNumericValue]);

  const handleMemorySub = useCallback(() => {
    if (currentNumericValue === null) return;
    setMemoryValue((prev) => prev - currentNumericValue);
    setHasMemory(true);
  }, [currentNumericValue]);

  const toggleAngleMode = useCallback(() => {
    setAngleMode((prev) => (prev === 'DEG' ? 'RAD' : 'DEG'));
  }, []);

  // Keyboard support with visual key depression
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const key = e.key;

      if (/^[0-9]$/.test(key)) {
        e.preventDefault();
        flashKeyPress(`num-${key}`);
        handleDigit(key);
        return;
      }

      if (key === '.') {
        e.preventDefault();
        flashKeyPress('dot');
        handleDecimal();
        return;
      }

      if (key === '+') {
        e.preventDefault();
        flashKeyPress('op-+');
        handleOperator('+');
        return;
      }
      if (key === '-') {
        e.preventDefault();
        flashKeyPress('op--');
        handleOperator('-');
        return;
      }
      if (key === '*') {
        e.preventDefault();
        flashKeyPress('op-×');
        handleOperator('×');
        return;
      }
      if (key === '/') {
        e.preventDefault();
        flashKeyPress('op-÷');
        handleOperator('÷');
        return;
      }
      if (key === '^') {
        e.preventDefault();
        flashKeyPress('sci-pow');
        handleOperator('^');
        return;
      }
      if (key === '%') {
        e.preventDefault();
        flashKeyPress('op-%');
        handlePostfix('%');
        return;
      }
      if (key === '!') {
        e.preventDefault();
        flashKeyPress('sci-fact');
        handlePostfix('!');
        return;
      }
      if (key === '(') {
        e.preventDefault();
        flashKeyPress('sci-lparen');
        handleConstantOrParen('(');
        return;
      }
      if (key === ')') {
        e.preventDefault();
        flashKeyPress('sci-rparen');
        handleConstantOrParen(')');
        return;
      }
      if (key === 'Enter' || key === '=') {
        e.preventDefault();
        flashKeyPress('eq');
        handleEvaluate();
        return;
      }
      if (key === 'Backspace') {
        e.preventDefault();
        flashKeyPress('bksp');
        handleBackspace();
        return;
      }
      if (key === 'Escape') {
        e.preventDefault();
        flashKeyPress('ac');
        handleClearAll();
        return;
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    flashKeyPress,
    handleDigit,
    handleDecimal,
    handleOperator,
    handlePostfix,
    handleConstantOrParen,
    handleEvaluate,
    handleBackspace,
    handleClearAll,
  ]);

  // Scientific Keypad Matrix (4 columns x 6 rows = 24 precision keys)
  const scientificKeys: KeyConfig[] = [
    {
      id: 'sci-sin',
      label: 'sin',
      ariaLabel: 'Sine',
      variant: 'sci',
      action: () => handleFunctionInsert('sin('),
    },
    {
      id: 'sci-cos',
      label: 'cos',
      ariaLabel: 'Cosine',
      variant: 'sci',
      action: () => handleFunctionInsert('cos('),
    },
    {
      id: 'sci-tan',
      label: 'tan',
      ariaLabel: 'Tangent',
      variant: 'sci',
      action: () => handleFunctionInsert('tan('),
    },
    {
      id: 'sci-log',
      label: 'log',
      ariaLabel: 'Logarithm base 10',
      variant: 'sci',
      action: () => handleFunctionInsert('log('),
    },
    {
      id: 'sci-asin',
      label: (
        <span>
          sin<sup className="text-[10px]">-1</sup>
        </span>
      ),
      ariaLabel: 'Inverse Sine',
      variant: 'sci',
      action: () => handleFunctionInsert('sin⁻¹('),
    },
    {
      id: 'sci-acos',
      label: (
        <span>
          cos<sup className="text-[10px]">-1</sup>
        </span>
      ),
      ariaLabel: 'Inverse Cosine',
      variant: 'sci',
      action: () => handleFunctionInsert('cos⁻¹('),
    },
    {
      id: 'sci-atan',
      label: (
        <span>
          tan<sup className="text-[10px]">-1</sup>
        </span>
      ),
      ariaLabel: 'Inverse Tangent',
      variant: 'sci',
      action: () => handleFunctionInsert('tan⁻¹('),
    },
    {
      id: 'sci-ln',
      label: 'ln',
      ariaLabel: 'Natural Logarithm',
      variant: 'sci',
      action: () => handleFunctionInsert('ln('),
    },
    {
      id: 'sci-sq',
      label: (
        <span>
          x<sup className="text-[10px]">2</sup>
        </span>
      ),
      ariaLabel: 'Square',
      variant: 'sci',
      action: () => handlePowerSuffix('2'),
    },
    {
      id: 'sci-sqrt',
      label: '√x',
      ariaLabel: 'Square Root',
      variant: 'sci',
      action: () => handleFunctionInsert('√('),
    },
    {
      id: 'sci-cube',
      label: (
        <span>
          x<sup className="text-[10px]">3</sup>
        </span>
      ),
      ariaLabel: 'Cube',
      variant: 'sci',
      action: () => handlePowerSuffix('3'),
    },
    {
      id: 'sci-cbrt',
      label: '∛x',
      ariaLabel: 'Cube Root',
      variant: 'sci',
      action: () => handleFunctionInsert('∛('),
    },
    {
      id: 'sci-pow',
      label: (
        <span>
          x<sup className="text-[10px]">y</sup>
        </span>
      ),
      ariaLabel: 'Power x to the y',
      variant: 'sci',
      action: () => handleOperator('^'),
    },
    {
      id: 'sci-exp10',
      label: (
        <span>
          10<sup className="text-[10px]">x</sup>
        </span>
      ),
      ariaLabel: '10 to the power of x',
      variant: 'sci',
      action: () => handleFunctionInsert('10^('),
    },
    {
      id: 'sci-expe',
      label: (
        <span>
          e<sup className="text-[10px]">x</sup>
        </span>
      ),
      ariaLabel: 'e to the power of x',
      variant: 'sci',
      action: () => handleFunctionInsert('e^('),
    },
    {
      id: 'sci-inv',
      label: '1/x',
      ariaLabel: 'Reciprocal',
      variant: 'sci',
      action: handleReciprocal,
    },
    {
      id: 'sci-lparen',
      label: '(',
      ariaLabel: 'Open Parenthesis',
      variant: 'sci',
      action: () => handleConstantOrParen('('),
    },
    {
      id: 'sci-rparen',
      label: ')',
      ariaLabel: 'Close Parenthesis',
      variant: 'sci',
      action: () => handleConstantOrParen(')'),
    },
    {
      id: 'sci-fact',
      label: 'x!',
      ariaLabel: 'Factorial',
      variant: 'sci',
      action: () => handlePostfix('!'),
    },
    {
      id: 'sci-abs',
      label: '|x|',
      ariaLabel: 'Absolute Value',
      variant: 'sci',
      action: () => handleFunctionInsert('abs('),
    },
    {
      id: 'sci-pi',
      label: 'π',
      ariaLabel: 'Pi Constant',
      variant: 'sci',
      action: () => handleConstantOrParen('π'),
    },
    {
      id: 'sci-e',
      label: 'e',
      ariaLabel: 'Euler Constant',
      variant: 'sci',
      action: () => handleConstantOrParen('e'),
    },
    {
      id: 'sci-ans',
      label: 'Ans',
      ariaLabel: 'Last Answer',
      variant: 'sci',
      action: () => handleConstantOrParen('Ans'),
    },
    {
      id: 'sci-angle',
      label: angleMode,
      ariaLabel: `Switch angle unit from ${angleMode}`,
      variant: 'sci',
      action: toggleAngleMode,
    },
  ];

  // Memory Row (4 columns x 1 row)
  const memoryKeys: KeyConfig[] = [
    {
      id: 'mem-mc',
      label: 'MC',
      ariaLabel: 'Memory Clear',
      variant: 'sci',
      action: handleMemoryClear,
    },
    {
      id: 'mem-mr',
      label: 'MR',
      ariaLabel: 'Memory Recall',
      variant: 'sci',
      action: handleMemoryRecall,
    },
    {
      id: 'mem-mp',
      label: 'M+',
      ariaLabel: 'Memory Add',
      variant: 'sci',
      action: handleMemoryAdd,
    },
    {
      id: 'mem-mm',
      label: 'M-',
      ariaLabel: 'Memory Subtract',
      variant: 'sci',
      action: handleMemorySub,
    },
  ];

  // Basic Keypad Matrix (4 columns x 5 rows)
  const basicKeys: KeyConfig[] = [
    {
      id: 'ac',
      label: 'AC',
      ariaLabel: 'All Clear',
      variant: 'clear',
      action: handleClearAll,
    },
    {
      id: 'bksp',
      label: <Delete className="w-5 h-5" />,
      ariaLabel: 'Backspace',
      variant: 'clear',
      action: handleBackspace,
    },
    {
      id: 'op-%',
      label: '%',
      ariaLabel: 'Percentage',
      variant: 'sci',
      action: () => handlePostfix('%'),
    },
    {
      id: 'op-÷',
      label: '÷',
      ariaLabel: 'Divide',
      variant: 'op',
      action: () => handleOperator('÷'),
    },
    {
      id: 'num-7',
      label: '7',
      ariaLabel: 'Seven',
      variant: 'num',
      action: () => handleDigit('7'),
    },
    {
      id: 'num-8',
      label: '8',
      ariaLabel: 'Eight',
      variant: 'num',
      action: () => handleDigit('8'),
    },
    {
      id: 'num-9',
      label: '9',
      ariaLabel: 'Nine',
      variant: 'num',
      action: () => handleDigit('9'),
    },
    {
      id: 'op-×',
      label: '×',
      ariaLabel: 'Multiply',
      variant: 'op',
      action: () => handleOperator('×'),
    },
    {
      id: 'num-4',
      label: '4',
      ariaLabel: 'Four',
      variant: 'num',
      action: () => handleDigit('4'),
    },
    {
      id: 'num-5',
      label: '5',
      ariaLabel: 'Five',
      variant: 'num',
      action: () => handleDigit('5'),
    },
    {
      id: 'num-6',
      label: '6',
      ariaLabel: 'Six',
      variant: 'num',
      action: () => handleDigit('6'),
    },
    {
      id: 'op--',
      label: '−',
      ariaLabel: 'Subtract',
      variant: 'op',
      action: () => handleOperator('-'),
    },
    {
      id: 'num-1',
      label: '1',
      ariaLabel: 'One',
      variant: 'num',
      action: () => handleDigit('1'),
    },
    {
      id: 'num-2',
      label: '2',
      ariaLabel: 'Two',
      variant: 'num',
      action: () => handleDigit('2'),
    },
    {
      id: 'num-3',
      label: '3',
      ariaLabel: 'Three',
      variant: 'num',
      action: () => handleDigit('3'),
    },
    {
      id: 'op-+',
      label: '+',
      ariaLabel: 'Add',
      variant: 'op',
      action: () => handleOperator('+'),
    },
    {
      id: 'sign',
      label: '+/-',
      ariaLabel: 'Toggle Positive or Negative',
      variant: 'sci',
      action: handleToggleSign,
    },
    {
      id: 'num-0',
      label: '0',
      ariaLabel: 'Zero',
      variant: 'num',
      action: () => handleDigit('0'),
    },
    {
      id: 'dot',
      label: '.',
      ariaLabel: 'Decimal Point',
      variant: 'num',
      action: handleDecimal,
    },
    {
      id: 'eq',
      label: '=',
      ariaLabel: 'Equals',
      variant: 'eq',
      action: handleEvaluate,
    },
  ];

  const handleSelectHistoryResult = (item: HistoryItem) => {
    setError(null);
    const raw = formatRawNumber(item.rawResult);
    if (isResultState || !expression) {
      setExpression(raw);
      setDisplayResult(item.result);
      setAnsValue(item.rawResult);
      setIsResultState(false);
    } else {
      setExpression((prev) => {
        const next = prev + raw;
        setDisplayResult(next);
        return next;
      });
    }
    setMobileHistoryOpen(false);
  };

  const handleSelectHistoryExpression = (item: HistoryItem) => {
    setError(null);
    setAngleMode(item.angleMode);
    setExpression(item.expression);
    setDisplayResult(item.expression);
    setIsResultState(false);
    setMobileHistoryOpen(false);
  };

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen flex flex-col bg-gradient-to-br from-slate-100 via-slate-100 to-blue-50/70 dark:from-[#060910] dark:via-[#0B111E] dark:to-[#0E172A] text-slate-900 dark:text-slate-100 transition-colors duration-300">
        {/* Clean Top Application Bar */}
        <header className="sticky top-0 z-30 border-b border-slate-200/80 dark:border-slate-800/80 bg-white/80 dark:bg-[#090E1A]/85 backdrop-blur-md">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-14 sm:h-16 flex items-center justify-between gap-4">
            {/* Zone 1: Brand Title */}
            <div className="flex items-center gap-2.5 whitespace-nowrap shrink-0">
              <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-blue-600 to-indigo-600 text-white flex items-center justify-center shadow-sm">
                <Calculator className="w-4 h-4" aria-hidden="true" />
              </div>
              <span className="text-lg font-bold tracking-tight text-slate-900 dark:text-white">
                Calibra
              </span>
            </div>

            {/* Zone 2: Mode Switcher (Basic | Scientific) */}
            <div
              className="flex items-center gap-1 p-1 rounded-xl bg-slate-200/75 dark:bg-slate-800/90 border border-slate-300/60 dark:border-slate-700/70"
              role="tablist"
              aria-label="Calculator Mode"
            >
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'basic'}
                onClick={() => setMode('basic')}
                className={`px-3 sm:px-4 py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                  mode === 'basic'
                    ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                Basic
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'scientific'}
                onClick={() => setMode('scientific')}
                className={`px-3 sm:px-4 py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                  mode === 'scientific'
                    ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                Scientific
              </button>
            </div>

            {/* Zone 3: Theme & Mobile History Trigger */}
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setMobileHistoryOpen(true)}
                className="lg:hidden flex items-center justify-center w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:bg-slate-200/70 dark:hover:bg-slate-700 transition-colors cursor-pointer"
                aria-label="Open calculation history"
                title="History & Shortcuts"
              >
                <History className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
                className="flex items-center gap-2 px-3 h-10 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:bg-slate-200/70 dark:hover:bg-slate-700 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
                title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              >
                {theme === 'dark' ? (
                  <>
                    <Sun className="w-4 h-4 text-amber-400" />
                    <span className="hidden sm:inline text-xs font-semibold">Light</span>
                  </>
                ) : (
                  <>
                    <Moon className="w-4 h-4 text-slate-700" />
                    <span className="hidden sm:inline text-xs font-semibold">Dark</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </header>

        {/* Main Studio Workspace */}
        <main className="flex-1 w-full max-w-6xl mx-auto px-3 sm:px-6 lg:px-8 py-4 sm:py-6 lg:py-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            {/* Left/Center: Tactile Calculator Instrument */}
            <section
              className="lg:col-span-8 flex flex-col justify-center"
              aria-label="Calculator"
            >
              <motion.div
                layout
                transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                className={`w-full mx-auto rounded-3xl p-4 sm:p-6 bg-white/95 dark:bg-[#111827]/95 border border-slate-200/90 dark:border-slate-800 shadow-[0_20px_50px_-15px_rgba(15,23,42,0.12)] dark:shadow-[0_24px_60px_-15px_rgba(0,0,0,0.65)] ${
                  mode === 'basic' ? 'max-w-[440px]' : 'max-w-[780px]'
                }`}
              >
                {/* Display Readout */}
                <CalculatorDisplay
                  expression={expression}
                  mainDisplay={displayResult}
                  livePreview={livePreview}
                  error={error}
                  isResultState={isResultState}
                  angleMode={angleMode}
                  onToggleAngleMode={toggleAngleMode}
                  memoryValue={memoryValue}
                  hasMemory={hasMemory}
                  mode={mode}
                />

                {/* Keypad Stage */}
                <div className="mt-5">
                  <AnimatePresence mode="wait" initial={false}>
                    {mode === 'scientific' ? (
                      <motion.div
                        key="scientific-grid"
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -6 }}
                        transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                        className="grid grid-cols-1 md:grid-cols-2 gap-3.5 sm:gap-4"
                      >
                        {/* Scientific 4x6 Function Matrix */}
                        <div
                          className="grid grid-cols-4 gap-2.5 sm:gap-3"
                          role="group"
                          aria-label="Scientific functions"
                        >
                          {scientificKeys.map((k) => (
                            <CalcButton
                              key={k.id}
                              label={k.label}
                              ariaLabel={k.ariaLabel}
                              title={k.title ?? k.ariaLabel}
                              variant={k.variant}
                              pressed={pressedKeyId === k.id}
                              onClick={k.action}
                            />
                          ))}
                        </div>

                        {/* Memory Strip + Standard 4x5 Arithmetic & Numeric Pad */}
                        <div className="flex flex-col gap-2.5 sm:gap-3">
                          <div
                            className="grid grid-cols-4 gap-2.5 sm:gap-3"
                            role="group"
                            aria-label="Memory functions"
                          >
                            {memoryKeys.map((k) => (
                              <CalcButton
                                key={k.id}
                                label={k.label}
                                ariaLabel={k.ariaLabel}
                                title={k.ariaLabel}
                                variant={k.variant}
                                pressed={pressedKeyId === k.id}
                                onClick={k.action}
                                disabled={k.id === 'mem-mr' && !hasMemory}
                              />
                            ))}
                          </div>
                          <div
                            className="grid grid-cols-4 gap-2.5 sm:gap-3"
                            role="group"
                            aria-label="Basic numeric keypad"
                          >
                            {basicKeys.map((k) => (
                              <CalcButton
                                key={k.id}
                                label={k.label}
                                ariaLabel={k.ariaLabel}
                                title={k.ariaLabel}
                                variant={k.variant}
                                pressed={pressedKeyId === k.id}
                                onClick={k.action}
                              />
                            ))}
                          </div>
                        </div>
                      </motion.div>
                    ) : (
                      <motion.div
                        key="basic-grid"
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -6 }}
                        transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                        className="grid grid-cols-4 gap-3"
                        role="group"
                        aria-label="Basic numeric keypad"
                      >
                        {basicKeys.map((k) => (
                          <CalcButton
                            key={k.id}
                            label={k.label}
                            ariaLabel={k.ariaLabel}
                            title={k.ariaLabel}
                            variant={k.variant}
                            pressed={pressedKeyId === k.id}
                            onClick={k.action}
                            className="min-h-[54px] sm:min-h-[60px]"
                          />
                        ))}
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              </motion.div>
            </section>

            {/* Right Column (Desktop): History Tape & Constants / Keyboard Reference */}
            <aside className="hidden lg:block lg:col-span-4 min-h-[540px] max-h-[680px]">
              <HistoryPanel
                history={history}
                onSelectResult={handleSelectHistoryResult}
                onSelectExpression={handleSelectHistoryExpression}
                onClearHistory={() => setHistory([])}
                onInsertConstant={(sym) => handleConstantOrParen(sym)}
              />
            </aside>
          </div>
        </main>

        {/* Mobile / Tablet Slide-Over History Sheet */}
        <AnimatePresence>
          {mobileHistoryOpen && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
              className="fixed inset-0 z-50 lg:hidden bg-slate-950/50 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
              onClick={() => setMobileHistoryOpen(false)}
            >
              <motion.div
                initial={{ y: 40, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                exit={{ y: 40, opacity: 0 }}
                transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                onClick={(e) => e.stopPropagation()}
                className="w-full sm:max-w-md h-[78vh] sm:h-[560px] rounded-t-3xl sm:rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col overflow-hidden"
              >
                <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200 dark:border-slate-800">
                  <span className="text-sm font-bold text-slate-900 dark:text-white">
                    History & Reference
                  </span>
                  <button
                    type="button"
                    onClick={() => setMobileHistoryOpen(false)}
                    className="p-2 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                    aria-label="Close panel"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <div className="flex-1 overflow-hidden p-2">
                  <HistoryPanel
                    history={history}
                    onSelectResult={handleSelectHistoryResult}
                    onSelectExpression={handleSelectHistoryExpression}
                    onClearHistory={() => setHistory([])}
                    onInsertConstant={(sym) => {
                      handleConstantOrParen(sym);
                      setMobileHistoryOpen(false);
                    }}
                  />
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </MotionConfig>
  );
}
