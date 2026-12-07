import { useAppStore } from '../../stores/appStore';
import type { SimulationKind } from '../../types/domain';
import { BiologyCellLab } from './simulations/BiologyCellLab';
import { ChemistryAtomLab } from './simulations/ChemistryAtomLab';
import { MathFractionLab } from './simulations/MathFractionLab';
import { MathFunctionLab } from './simulations/MathFunctionLab';
import { PhysicsProjectileLab } from './simulations/PhysicsProjectileLab';

const LAB_TABS: { id: SimulationKind; label: string; subject: string }[] = [
  { id: 'math-function', label: 'Function Grapher', subject: 'Mathematics' },
  { id: 'math-fraction', label: 'Fraction Lab', subject: 'Mathematics' },
  { id: 'physics-projectile', label: 'Projectile Kinematics', subject: 'Physics' },
  { id: 'chemistry-atom', label: 'Bohr Atomic Shells', subject: 'Chemistry' },
  { id: 'biology-cell', label: 'Eukaryotic Cell', subject: 'Biology' },
];

export function VisualStudioView() {
  const selected = useAppStore((s) => s.selectedSimulation);
  const navigate = useAppStore((s) => s.navigate);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold text-slate-900 dark:text-slate-100">
            Visual Learning Studio
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Manipulate variables directly and observe immediate mathematical, physical, chemical, and biological responses.
          </p>
        </div>
        <button
          type="button"
          onClick={() => navigate('programming')}
          className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs sm:text-sm font-medium hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap self-start"
        >
          Open Programming Lab
        </button>
      </div>

      {/* Interactive Switcher */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-2 border-b border-slate-200 dark:border-slate-800">
        {LAB_TABS.map((tab) => {
          const active = selected === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => navigate('studio', { simulation: tab.id })}
              className={`px-3.5 py-2 rounded-lg text-xs sm:text-sm font-medium whitespace-nowrap transition-colors ${
                active
                  ? 'bg-slate-900 dark:bg-sky-500 text-white dark:text-slate-950'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {selected === 'math-function' && <MathFunctionLab />}
      {selected === 'math-fraction' && <MathFractionLab />}
      {selected === 'physics-projectile' && <PhysicsProjectileLab />}
      {selected === 'chemistry-atom' && <ChemistryAtomLab />}
      {selected === 'biology-cell' && <BiologyCellLab />}
    </div>
  );
}
