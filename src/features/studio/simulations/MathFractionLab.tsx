import { useState } from 'react';
import { MathFormula } from '../../../components/ui/MathFormula';

function gcd(x: number, y: number): number {
  let a = Math.abs(x);
  let b = Math.abs(y);
  while (b !== 0) {
    const t = b;
    b = a % b;
    a = t;
  }
  return a || 1;
}

export function MathFractionLab() {
  const [numA, setNumA] = useState(1);
  const [denA, setDenA] = useState(4);
  const [numB, setNumB] = useState(1);
  const [denB, setDenB] = useState(2);
  const [scaleFactor, setScaleFactor] = useState(2);

  const sumNum = numA * denB + numB * denA;
  const sumDen = denA * denB;
  const divisor = gcd(sumNum, sumDen);
  const simpNum = sumNum / divisor;
  const simpDen = sumDen / divisor;

  const valA = numA / denA;
  const valB = numB / denB;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <div className="lg:col-span-8 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
            Visual Proportion & Equivalence Bars
          </h3>
          <div className="text-sm">
            <MathFormula
              latex={`\\frac{${numA}}{${denA}} + \\frac{${numB}}{${denB}} = \\frac{${simpNum}}{${simpDen}}`}
              displayMode={false}
            />
          </div>
        </div>

        {/* Fraction A Bar */}
        <div className="space-y-2">
          <div className="flex justify-between text-xs font-medium tabular-nums">
            <span>
              Fraction A: {numA}/{denA} ({(valA * 100).toFixed(1)}%)
            </span>
            <span className="font-mono text-sky-700 dark:text-sky-400">
              Scaled ×{scaleFactor}: {numA * scaleFactor}/{denA * scaleFactor}
            </span>
          </div>
          <div className="grid gap-1 h-10" style={{ gridTemplateColumns: `repeat(${denA}, minmax(0, 1fr))` }}>
            {Array.from({ length: denA }, (_, i) => (
              <div
                key={`a-${i}`}
                className={`rounded border ${
                  i < numA
                    ? 'bg-sky-600 border-sky-700 dark:bg-sky-500 dark:border-sky-400'
                    : 'bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700'
                }`}
              />
            ))}
          </div>
          {/* Equivalent Scaled Bar */}
          <div
            className="grid gap-0.5 h-5"
            style={{ gridTemplateColumns: `repeat(${denA * scaleFactor}, minmax(0, 1fr))` }}
          >
            {Array.from({ length: denA * scaleFactor }, (_, i) => (
              <div
                key={`as-${i}`}
                className={`rounded-sm ${
                  i < numA * scaleFactor
                    ? 'bg-sky-400/70 dark:bg-sky-400/50'
                    : 'bg-slate-100 dark:bg-slate-800/70'
                }`}
              />
            ))}
          </div>
        </div>

        {/* Fraction B Bar */}
        <div className="space-y-2">
          <div className="flex justify-between text-xs font-medium tabular-nums">
            <span>
              Fraction B: {numB}/{denB} ({(valB * 100).toFixed(1)}%)
            </span>
            <span className="font-mono text-emerald-700 dark:text-emerald-400">
              Comparison: {valA > valB ? 'A > B' : valA < valB ? 'A < B' : 'Equivalent (A = B)'}
            </span>
          </div>
          <div className="grid gap-1 h-10" style={{ gridTemplateColumns: `repeat(${denB}, minmax(0, 1fr))` }}>
            {Array.from({ length: denB }, (_, i) => (
              <div
                key={`b-${i}`}
                className={`rounded border ${
                  i < numB
                    ? 'bg-emerald-600 border-emerald-700 dark:bg-emerald-500 dark:border-emerald-400'
                    : 'bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700'
                }`}
              />
            ))}
          </div>
        </div>

        {/* Combined Sum Meter */}
        <div className="space-y-2 pt-3 border-t border-slate-200 dark:border-slate-800">
          <div className="flex justify-between text-xs font-medium tabular-nums">
            <span>Combined Sum (up to 2 wholes)</span>
            <span className="font-mono">
              {simpNum}/{simpDen} = {((valA + valB) * 100).toFixed(1)}%
            </span>
          </div>
          <div className="h-4 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden flex">
            <div
              className="bg-sky-600 h-full transition-all"
              style={{ width: `${Math.min(100, (valA / 2) * 100)}%` }}
            />
            <div
              className="bg-emerald-600 h-full transition-all"
              style={{ width: `${Math.min(100 - Math.min(100, (valA / 2) * 100), (valB / 2) * 100)}%` }}
            />
          </div>
        </div>
      </div>

      {/* Controls */}
      <div className="lg:col-span-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4 text-xs">
        <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
          Partition Sliders
        </h3>

        <label className="block space-y-1">
          <div className="flex justify-between font-medium tabular-nums">
            <span>Fraction A Numerator</span>
            <span className="font-mono">{numA}</span>
          </div>
          <input
            type="range"
            min={0}
            max={denA}
            value={numA}
            onChange={(e) => setNumA(Number(e.target.value))}
            className="w-full accent-sky-600"
          />
        </label>

        <label className="block space-y-1">
          <div className="flex justify-between font-medium tabular-nums">
            <span>Fraction A Denominator</span>
            <span className="font-mono">{denA}</span>
          </div>
          <input
            type="range"
            min={1}
            max={12}
            value={denA}
            onChange={(e) => {
              const next = Number(e.target.value);
              setDenA(next);
              if (numA > next) setNumA(next);
            }}
            className="w-full accent-sky-600"
          />
        </label>

        <label className="block space-y-1 pt-2 border-t border-slate-200 dark:border-slate-800">
          <div className="flex justify-between font-medium tabular-nums">
            <span>Fraction B Numerator</span>
            <span className="font-mono">{numB}</span>
          </div>
          <input
            type="range"
            min={0}
            max={denB}
            value={numB}
            onChange={(e) => setNumB(Number(e.target.value))}
            className="w-full accent-emerald-600"
          />
        </label>

        <label className="block space-y-1">
          <div className="flex justify-between font-medium tabular-nums">
            <span>Fraction B Denominator</span>
            <span className="font-mono">{denB}</span>
          </div>
          <input
            type="range"
            min={1}
            max={12}
            value={denB}
            onChange={(e) => {
              const next = Number(e.target.value);
              setDenB(next);
              if (numB > next) setNumB(next);
            }}
            className="w-full accent-emerald-600"
          />
        </label>

        <label className="block space-y-1 pt-2 border-t border-slate-200 dark:border-slate-800">
          <div className="flex justify-between font-medium tabular-nums">
            <span>Equivalence Scale Factor</span>
            <span className="font-mono">×{scaleFactor}</span>
          </div>
          <input
            type="range"
            min={1}
            max={4}
            value={scaleFactor}
            onChange={(e) => setScaleFactor(Number(e.target.value))}
            className="w-full accent-sky-600"
          />
        </label>
      </div>
    </div>
  );
}
