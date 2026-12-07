import { RotateCcw } from 'lucide-react';
import { useMemo, useState } from 'react';
import { MathFormula } from '../../../components/ui/MathFormula';

export function MathFunctionLab() {
  const [family, setFamily] = useState<'quadratic' | 'sine'>('quadratic');
  const [a, setA] = useState(1);
  const [h, setH] = useState(1);
  const [k, setK] = useState(-2);
  const [probeX, setProbeX] = useState(2);

  const width = 560;
  const height = 340;
  const xMin = -8;
  const xMax = 8;
  const yMin = -6;
  const yMax = 6;

  const toPxX = (x: number) => ((x - xMin) / (xMax - xMin)) * width;
  const toPxY = (y: number) => height - ((y - yMin) / (yMax - yMin)) * height;

  const evaluate = (x: number) => {
    if (family === 'quadratic') {
      return a * Math.pow(x - h, 2) + k;
    }
    return a * Math.sin(x - h) + k;
  };

  const derivativeAt = (x: number) => {
    if (family === 'quadratic') {
      return 2 * a * (x - h);
    }
    return a * Math.cos(x - h);
  };

  const curvePath = useMemo(() => {
    const pts: string[] = [];
    for (let i = 0; i <= 160; i += 1) {
      const x = xMin + (i / 160) * (xMax - xMin);
      const y = evaluate(x);
      const clampedY = Math.max(yMin - 2, Math.min(yMax + 2, y));
      pts.push(`${i === 0 ? 'M' : 'L'} ${toPxX(x).toFixed(1)} ${toPxY(clampedY).toFixed(1)}`);
    }
    return pts.join(' ');
  }, [family, a, h, k]);

  const probeY = evaluate(probeX);
  const slope = derivativeAt(probeX);
  const tangentX1 = probeX - 2.2;
  const tangentY1 = probeY + slope * -2.2;
  const tangentX2 = probeX + 2.2;
  const tangentY2 = probeY + slope * 2.2;

  const latexFormula =
    family === 'quadratic'
      ? `f(x) = ${a.toFixed(1)}(x ${h >= 0 ? `- ${h.toFixed(1)}` : `+ ${Math.abs(h).toFixed(1)}`})^2 ${k >= 0 ? `+ ${k.toFixed(1)}` : `- ${Math.abs(k).toFixed(1)}`}`
      : `f(x) = ${a.toFixed(1)}\\sin(x ${h >= 0 ? `- ${h.toFixed(1)}` : `+ ${Math.abs(h).toFixed(1)}`}) ${k >= 0 ? `+ ${k.toFixed(1)}` : `- ${Math.abs(k).toFixed(1)}`}`;

  const reset = () => {
    setA(1);
    setH(1);
    setK(-2);
    setProbeX(2);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left Interactive Stage */}
      <div className="lg:col-span-8 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
            <MathFormula latex={latexFormula} displayMode={false} />
          </div>
          <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
            <button
              type="button"
              onClick={() => setFamily('quadratic')}
              className={`px-2.5 py-1 text-xs font-medium rounded-md ${
                family === 'quadratic'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              Quadratic
            </button>
            <button
              type="button"
              onClick={() => setFamily('sine')}
              className={`px-2.5 py-1 text-xs font-medium rounded-md ${
                family === 'sine'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              Sinusoidal
            </button>
          </div>
        </div>

        <svg
          viewBox={`0 0 ${width} ${height}`}
          role="img"
          aria-label="Interactive coordinate plane showing function curve and tangent line"
          className="w-full h-auto rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800"
        >
          {/* Grid lines */}
          {Array.from({ length: 17 }, (_, idx) => xMin + idx).map((gx) => (
            <line
              key={`gx-${gx}`}
              x1={toPxX(gx)}
              y1={0}
              x2={toPxX(gx)}
              y2={height}
              stroke={gx === 0 ? '#64748b' : '#cbd5e1'}
              strokeOpacity={gx === 0 ? 0.7 : 0.3}
              strokeWidth={gx === 0 ? 1.5 : 1}
            />
          ))}
          {Array.from({ length: 13 }, (_, idx) => yMin + idx).map((gy) => (
            <line
              key={`gy-${gy}`}
              x1={0}
              y1={toPxY(gy)}
              x2={width}
              y2={toPxY(gy)}
              stroke={gy === 0 ? '#64748b' : '#cbd5e1'}
              strokeOpacity={gy === 0 ? 0.7 : 0.3}
              strokeWidth={gy === 0 ? 1.5 : 1}
            />
          ))}

          {/* Function Curve */}
          <path d={curvePath} fill="none" stroke="#0284c7" strokeWidth="2.75" />

          {/* Tangent Line at probeX */}
          <line
            x1={toPxX(tangentX1)}
            y1={toPxY(tangentY1)}
            x2={toPxX(tangentX2)}
            y2={toPxY(tangentY2)}
            stroke="#d97706"
            strokeWidth="2"
            strokeDasharray="5 4"
          />

          {/* Vertex or Phase Origin Marker */}
          <circle cx={toPxX(h)} cy={toPxY(k)} r="5" fill="#059669" />
          {/* Probe Point */}
          <circle cx={toPxX(probeX)} cy={toPxY(probeY)} r="6" fill="#d97706" />
        </svg>

        <div className="grid grid-cols-3 gap-3 text-xs tabular-nums pt-1">
          <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
            <span className="text-slate-500 dark:text-slate-400 block">
              {family === 'quadratic' ? 'Vertex (h, k)' : 'Phase Center'}
            </span>
            <span className="font-mono font-semibold text-emerald-700 dark:text-emerald-400">
              ({h.toFixed(1)}, {k.toFixed(1)})
            </span>
          </div>
          <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
            <span className="text-slate-500 dark:text-slate-400 block">Point (x, f(x))</span>
            <span className="font-mono font-semibold text-slate-900 dark:text-slate-100">
              ({probeX.toFixed(1)}, {probeY.toFixed(2)})
            </span>
          </div>
          <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
            <span className="text-slate-500 dark:text-slate-400 block">Tangent Slope f'(x)</span>
            <span className="font-mono font-semibold text-amber-700 dark:text-amber-400">
              {slope.toFixed(2)}
            </span>
          </div>
        </div>
      </div>

      {/* Right Control Deck */}
      <div className="lg:col-span-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-5">
        <div className="flex items-center justify-between">
          <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
            Transformation Controls
          </h3>
          <button
            type="button"
            onClick={reset}
            className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-sky-600"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            Reset
          </button>
        </div>

        <div className="space-y-4 text-xs">
          <label className="block space-y-1.5">
            <div className="flex justify-between font-medium tabular-nums">
              <span>Scale / Amplitude (a)</span>
              <span className="font-mono">{a.toFixed(1)}</span>
            </div>
            <input
              type="range"
              min={-3}
              max={3}
              step={0.2}
              value={a}
              onChange={(e) => setA(Number(e.target.value))}
              className="w-full accent-sky-600"
            />
          </label>

          <label className="block space-y-1.5">
            <div className="flex justify-between font-medium tabular-nums">
              <span>Horizontal Shift (h units)</span>
              <span className="font-mono">{h.toFixed(1)}</span>
            </div>
            <input
              type="range"
              min={-5}
              max={5}
              step={0.5}
              value={h}
              onChange={(e) => setH(Number(e.target.value))}
              className="w-full accent-sky-600"
            />
          </label>

          <label className="block space-y-1.5">
            <div className="flex justify-between font-medium tabular-nums">
              <span>Vertical Shift (k units)</span>
              <span className="font-mono">{k.toFixed(1)}</span>
            </div>
            <input
              type="range"
              min={-4}
              max={4}
              step={0.5}
              value={k}
              onChange={(e) => setK(Number(e.target.value))}
              className="w-full accent-sky-600"
            />
          </label>

          <label className="block space-y-1.5 pt-2 border-t border-slate-200 dark:border-slate-800">
            <div className="flex justify-between font-medium tabular-nums">
              <span>Tangent Probe Position (x)</span>
              <span className="font-mono">{probeX.toFixed(1)}</span>
            </div>
            <input
              type="range"
              min={-6}
              max={6}
              step={0.2}
              value={probeX}
              onChange={(e) => setProbeX(Number(e.target.value))}
              className="w-full accent-amber-600"
            />
          </label>
        </div>

        <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed border-t border-slate-200 dark:border-slate-800 pt-3">
          {a === 0
            ? 'When a = 0, the curve flattens into the horizontal line y = k with zero slope everywhere.'
            : family === 'quadratic'
            ? `Because a ${a > 0 ? '> 0, the parabola opens upward' : '< 0, the parabola opens downward'}. Moving the tangent probe past x = ${h.toFixed(1)} reverses the sign of f'(x).`
            : 'Adjusting h shifts the wave phase horizontally, while f\'(x) = a·cos(x - h) peaks where the curve crosses its midline.'}
        </p>
      </div>
    </div>
  );
}
