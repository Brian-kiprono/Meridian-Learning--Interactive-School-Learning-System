import { Pause, Play, RotateCcw } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';

const PLANETS = [
  { id: 'earth', name: 'Earth', g: 9.81 },
  { id: 'moon', name: 'Moon', g: 1.62 },
  { id: 'mars', name: 'Mars', g: 3.71 },
] as const;

export function PhysicsProjectileLab() {
  const [angleDeg, setAngleDeg] = useState(45);
  const [speed, setSpeed] = useState(22);
  const [planetIdx, setPlanetIdx] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);

  const planet = PLANETS[planetIdx];
  const rad = (angleDeg * Math.PI) / 180;
  const vx = speed * Math.cos(rad);
  const vy0 = speed * Math.sin(rad);
  const totalFlight = (2 * vy0) / planet.g;
  const maxHeight = (vy0 * vy0) / (2 * planet.g);
  const totalRange = vx * totalFlight;

  useEffect(() => {
    if (!playing) return;
    let rafId = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      setTime((prev) => {
        const next = prev + dt;
        if (next >= totalFlight) {
          setPlaying(false);
          return totalFlight;
        }
        return next;
      });
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [playing, totalFlight]);

  const curX = vx * time;
  const curY = Math.max(0, vy0 * time - 0.5 * planet.g * time * time);
  const curVy = vy0 - planet.g * time;

  const width = 560;
  const height = 280;
  const padLeft = 40;
  const padBottom = 30;
  const scaleX = (width - padLeft - 24) / Math.max(60, totalRange * 1.08);
  const scaleY = (height - padBottom - 24) / Math.max(25, maxHeight * 1.15);
  const scale = Math.min(scaleX, scaleY);

  const toX = (m: number) => padLeft + m * scale;
  const toY = (m: number) => height - padBottom - m * scale;

  const arcPath = useMemo(() => {
    const pts: string[] = [];
    const steps = 60;
    for (let i = 0; i <= steps; i += 1) {
      const t = (i / steps) * totalFlight;
      const x = vx * t;
      const y = Math.max(0, vy0 * t - 0.5 * planet.g * t * t);
      pts.push(`${i === 0 ? 'M' : 'L'} ${toX(x).toFixed(1)} ${toY(y).toFixed(1)}`);
    }
    return pts.join(' ');
  }, [vx, vy0, planet.g, totalFlight, scale]);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <div className="lg:col-span-8 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
            Projectile Trajectory Stage ({planet.name}, g = {planet.g} m/s²)
          </h3>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                if (time >= totalFlight) setTime(0);
                setPlaying((p) => !p);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-xs font-medium"
            >
              {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              <span>{playing ? 'Pause' : 'Launch'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setPlaying(false);
                setTime(0);
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset</span>
            </button>
          </div>
        </div>

        <svg
          viewBox={`0 0 ${width} ${height}`}
          role="img"
          aria-label="Projectile trajectory curve with live velocity vectors"
          className="w-full h-auto rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800"
        >
          {/* Ground line */}
          <line x1={padLeft} y1={toY(0)} x2={width - 12} y2={toY(0)} stroke="#64748b" strokeWidth="1.5" />
          <line x1={padLeft} y1={16} x2={padLeft} y2={toY(0)} stroke="#64748b" strokeWidth="1.5" />

          {/* Parabolic Path */}
          <path d={arcPath} fill="none" stroke="#0284c7" strokeWidth="2.5" strokeDasharray="6 4" />

          {/* Projectile */}
          <circle cx={toX(curX)} cy={toY(curY)} r="7" fill="#d97706" />

          {/* Velocity Component Vectors */}
          <line
            x1={toX(curX)}
            y1={toY(curY)}
            x2={toX(curX) + vx * 1.4}
            y2={toY(curY)}
            stroke="#059669"
            strokeWidth="2.2"
          />
          <line
            x1={toX(curX)}
            y1={toY(curY)}
            x2={toX(curX)}
            y2={toY(curY) - curVy * 1.4}
            stroke="#dc2626"
            strokeWidth="2.2"
          />
        </svg>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs tabular-nums">
          <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
            <span className="text-slate-500 dark:text-slate-400 block">Range</span>
            <span className="font-mono font-semibold">{totalRange.toFixed(1)} m</span>
          </div>
          <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
            <span className="text-slate-500 dark:text-slate-400 block">Max Altitude</span>
            <span className="font-mono font-semibold">{maxHeight.toFixed(1)} m</span>
          </div>
          <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
            <span className="text-slate-500 dark:text-slate-400 block">Flight Time</span>
            <span className="font-mono font-semibold">{totalFlight.toFixed(2)} s</span>
          </div>
          <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
            <span className="text-slate-500 dark:text-slate-400 block">Live (vx, vy)</span>
            <span className="font-mono font-semibold">
              {vx.toFixed(1)}, {curVy.toFixed(1)} m/s
            </span>
          </div>
        </div>
      </div>

      <div className="lg:col-span-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4 text-xs">
        <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
          Launch Parameters
        </h3>

        <label className="block space-y-1.5">
          <div className="flex justify-between font-medium tabular-nums">
            <span>Launch Angle (θ)</span>
            <span className="font-mono">{angleDeg}°</span>
          </div>
          <input
            type="range"
            min={10}
            max={85}
            value={angleDeg}
            onChange={(e) => {
              setPlaying(false);
              setTime(0);
              setAngleDeg(Number(e.target.value));
            }}
            className="w-full accent-sky-600"
          />
        </label>

        <label className="block space-y-1.5">
          <div className="flex justify-between font-medium tabular-nums">
            <span>Initial Speed (v₀)</span>
            <span className="font-mono">{speed} m/s</span>
          </div>
          <input
            type="range"
            min={5}
            max={35}
            value={speed}
            onChange={(e) => {
              setPlaying(false);
              setTime(0);
              setSpeed(Number(e.target.value));
            }}
            className="w-full accent-sky-600"
          />
        </label>

        <div className="space-y-1.5">
          <span className="font-medium block">Gravitational Environment</span>
          <div className="grid grid-cols-3 gap-1.5">
            {PLANETS.map((p, idx) => (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  setPlaying(false);
                  setTime(0);
                  setPlanetIdx(idx);
                }}
                className={`py-2 px-2 rounded-lg border text-xs font-medium ${
                  planetIdx === idx
                    ? 'border-sky-600 bg-sky-50 dark:bg-sky-950/40 text-sky-700 dark:text-sky-300'
                    : 'border-slate-200 dark:border-slate-800'
                }`}
              >
                {p.name}
              </button>
            ))}
          </div>
        </div>

        <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed pt-2 border-t border-slate-200 dark:border-slate-800">
          Educational Scope: Neglects aerodynamic drag and planetary curvature to isolate uniform gravitational acceleration.
        </p>
      </div>
    </div>
  );
}
