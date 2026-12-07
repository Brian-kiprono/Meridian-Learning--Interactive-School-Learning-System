import { useState } from 'react';

interface ElementInfo {
  z: number;
  symbol: string;
  name: string;
  neutrons: number;
  category: string;
}

const ELEMENTS: ElementInfo[] = [
  { z: 1, symbol: 'H', name: 'Hydrogen', neutrons: 0, category: 'Reactive Nonmetal' },
  { z: 2, symbol: 'He', name: 'Helium', neutrons: 2, category: 'Noble Gas (Full Shell)' },
  { z: 3, symbol: 'Li', name: 'Lithium', neutrons: 4, category: 'Alkali Metal' },
  { z: 4, symbol: 'Be', name: 'Beryllium', neutrons: 5, category: 'Alkaline Earth' },
  { z: 5, symbol: 'B', name: 'Boron', neutrons: 6, category: 'Metalloid' },
  { z: 6, symbol: 'C', name: 'Carbon', neutrons: 6, category: 'Tetravalent Nonmetal' },
  { z: 7, symbol: 'N', name: 'Nitrogen', neutrons: 7, category: 'Reactive Nonmetal' },
  { z: 8, symbol: 'O', name: 'Oxygen', neutrons: 8, category: 'Reactive Nonmetal' },
  { z: 9, symbol: 'F', name: 'Fluorine', neutrons: 10, category: 'Halogen' },
  { z: 10, symbol: 'Ne', name: 'Neon', neutrons: 10, category: 'Noble Gas (Full Shell)' },
  { z: 11, symbol: 'Na', name: 'Sodium', neutrons: 12, category: 'Alkali Metal' },
  { z: 12, symbol: 'Mg', name: 'Magnesium', neutrons: 12, category: 'Alkaline Earth' },
  { z: 13, symbol: 'Al', name: 'Aluminum', neutrons: 14, category: 'Post-Transition Metal' },
  { z: 14, symbol: 'Si', name: 'Silicon', neutrons: 14, category: 'Metalloid' },
  { z: 15, symbol: 'P', name: 'Phosphorus', neutrons: 16, category: 'Reactive Nonmetal' },
  { z: 16, symbol: 'S', name: 'Sulfur', neutrons: 16, category: 'Reactive Nonmetal' },
  { z: 17, symbol: 'Cl', name: 'Chlorine', neutrons: 18, category: 'Halogen' },
  { z: 18, symbol: 'Ar', name: 'Argon', neutrons: 22, category: 'Noble Gas (Full Shell)' },
];

export function ChemistryAtomLab() {
  const [atomicNum, setAtomicNum] = useState(6); // Carbon default
  const el = ELEMENTS[atomicNum - 1];

  const shell1 = Math.min(2, el.z);
  const shell2 = Math.min(8, Math.max(0, el.z - 2));
  const shell3 = Math.max(0, el.z - 10);
  const shells = [shell1, shell2, shell3].filter((count) => count > 0);
  const valence = shells[shells.length - 1] ?? 0;

  const radii = [52, 90, 128];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col items-center space-y-3">
        <div className="w-full flex items-center justify-between">
          <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
            {el.name} ({el.symbol}) — Atomic Number {el.z}
          </h3>
          <span className="text-xs font-medium text-sky-700 dark:text-sky-400">{el.category}</span>
        </div>

        <svg
          viewBox="0 0 300 300"
          role="img"
          aria-label={`Bohr shell diagram of ${el.name} with ${el.z} electrons`}
          className="w-full max-w-[320px] h-auto"
        >
          {/* Shells */}
          {shells.map((count, sIdx) => {
            const r = radii[sIdx];
            return (
              <g key={`shell-${sIdx}`}>
                <circle
                  cx={150}
                  cy={150}
                  r={r}
                  fill="none"
                  stroke="#94a3b8"
                  strokeWidth="1.25"
                  strokeDasharray="4 3"
                />
                {Array.from({ length: count }, (_, eIdx) => {
                  const angle = (eIdx / count) * Math.PI * 2 - Math.PI / 2;
                  const ex = 150 + r * Math.cos(angle);
                  const ey = 150 + r * Math.sin(angle);
                  const isValence = sIdx === shells.length - 1;
                  return (
                    <circle
                      key={`e-${sIdx}-${eIdx}`}
                      cx={ex}
                      cy={ey}
                      r={5}
                      fill={isValence ? '#0284c7' : '#64748b'}
                    />
                  );
                })}
              </g>
            );
          })}

          {/* Nucleus */}
          <circle cx={150} cy={150} r={22} fill="#0f766e" />
          <text
            x={150}
            y={148}
            textAnchor="middle"
            className="fill-white text-xs font-bold font-mono"
          >
            {el.symbol}
          </text>
          <text
            x={150}
            y={162}
            textAnchor="middle"
            className="fill-teal-100 text-[9px] font-mono"
          >
            {el.z}p+ {el.neutrons}n
          </text>
        </svg>
      </div>

      <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4 text-xs">
        <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
          Element Selector (Z = 1 to 18)
        </h3>

        <label className="block space-y-1.5">
          <div className="flex justify-between font-medium tabular-nums">
            <span>Atomic Number (Protons)</span>
            <span className="font-mono">{el.z}</span>
          </div>
          <input
            type="range"
            min={1}
            max={18}
            value={atomicNum}
            onChange={(e) => setAtomicNum(Number(e.target.value))}
            className="w-full accent-sky-600"
          />
        </label>

        <div className="grid grid-cols-6 gap-1.5">
          {ELEMENTS.map((item) => (
            <button
              key={item.z}
              type="button"
              onClick={() => setAtomicNum(item.z)}
              className={`py-1.5 rounded border text-center font-mono ${
                item.z === atomicNum
                  ? 'border-sky-600 bg-sky-50 dark:bg-sky-950/40 text-sky-700 dark:text-sky-300 font-semibold'
                  : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              {item.symbol}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-200 dark:border-slate-800 tabular-nums">
          <div>
            <span className="text-slate-500 block">Shell Occupancy</span>
            <span className="font-mono font-semibold text-sm">{shells.join(' · ')}</span>
          </div>
          <div>
            <span className="text-slate-500 block">Valence Electrons</span>
            <span className="font-mono font-semibold text-sm text-sky-700 dark:text-sky-400">
              {valence}
            </span>
          </div>
        </div>

        <p className="text-slate-500 dark:text-slate-400 leading-relaxed pt-2 border-t border-slate-200 dark:border-slate-800">
          Educational Scope: Simplified Bohr shells accurately depict principal energy levels and valence counts for Z = 1–18; exact quantum models treat electrons as 3D probability orbitals.
        </p>
      </div>
    </div>
  );
}
