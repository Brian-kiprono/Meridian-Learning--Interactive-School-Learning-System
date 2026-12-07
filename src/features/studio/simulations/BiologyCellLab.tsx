import { useState } from 'react';
import { MediaFrame } from '../../../components/ui/MediaFrame';

interface Organelle {
  id: string;
  name: string;
  role: string;
  inputs: string;
  outputs: string;
  xPercent: number;
  yPercent: number;
}

const ORGANELLES: Organelle[] = [
  {
    id: 'nucleus',
    name: 'Nucleus & Nucleolus',
    role: 'Houses chromosomal DNA and coordinates gene transcription and ribosomal RNA assembly.',
    inputs: 'Nucleotides, transcription factors',
    outputs: 'mRNA transcripts, ribosomal subunits',
    xPercent: 48,
    yPercent: 34,
  },
  {
    id: 'mitochondrion',
    name: 'Mitochondrion',
    role: 'Performs cellular respiration along folded cristae to synthesize ATP for cellular work.',
    inputs: 'Pyruvate, Oxygen (O₂), ADP + Pi',
    outputs: 'ATP, CO₂, H₂O',
    xPercent: 78,
    yPercent: 42,
  },
  {
    id: 'rough-er',
    name: 'Rough Endoplasmic Reticulum',
    role: 'Studded with ribosomes to translate and fold secretory and membrane proteins.',
    inputs: 'mRNA, amino acids',
    outputs: 'Folded polypeptides in transport vesicles',
    xPercent: 36,
    yPercent: 52,
  },
  {
    id: 'golgi',
    name: 'Golgi Apparatus',
    role: 'Modifies, sorts, and packages proteins and lipids into targeted vesicles.',
    inputs: 'Unprocessed ER vesicles',
    outputs: 'Glycoproteins, lysosomes, secretory vesicles',
    xPercent: 68,
    yPercent: 64,
  },
  {
    id: 'membrane',
    name: 'Plasma Membrane & Aquaporins',
    role: 'Selectively permeable phospholipid bilayer regulating ion, nutrient, and water transport.',
    inputs: 'Extracellular nutrients & signals',
    outputs: 'Regulated intracellular homeostasis',
    xPercent: 28,
    yPercent: 76,
  },
];

export function BiologyCellLab() {
  const [selectedId, setSelectedId] = useState<string>('nucleus');
  const selected = ORGANELLES.find((o) => o.id === selectedId) ?? ORGANELLES[0];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
            Interactive Eukaryotic Cell Cross-Section
          </h3>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            Select a marker to inspect
          </span>
        </div>

        <div className="relative rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800">
          <MediaFrame
            src="/src/assets/images/course_biology_cell_1796661342359.jpg"
            alt="Cross section diagram of a eukaryotic cell"
            title="Eukaryotic Cell Architecture"
            className="w-full h-auto block"
          />
          {ORGANELLES.map((org, index) => {
            const active = org.id === selected.id;
            return (
              <button
                key={org.id}
                type="button"
                onClick={() => setSelectedId(org.id)}
                aria-label={`Inspect ${org.name}`}
                style={{ left: `${org.xPercent}%`, top: `${org.yPercent}%` }}
                className={`-translate-x-1/2 -translate-y-1/2 absolute w-7 h-7 rounded-full text-xs font-bold border-2 transition-transform ${
                  active
                    ? 'bg-sky-600 text-white border-white scale-110 shadow-md'
                    : 'bg-white/95 text-slate-900 border-sky-600 hover:scale-105'
                }`}
              >
                {index + 1}
              </button>
            );
          })}
        </div>
      </div>

      <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap gap-1.5">
          {ORGANELLES.map((org, index) => (
            <button
              key={org.id}
              type="button"
              onClick={() => setSelectedId(org.id)}
              className={`px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors ${
                org.id === selected.id
                  ? 'bg-slate-900 dark:bg-sky-500 text-white dark:text-slate-950'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
              }`}
            >
              {index + 1}. {org.name.split(' ')[0]}
            </button>
          ))}
        </div>

        <div className="space-y-3 pt-2 border-t border-slate-200 dark:border-slate-800">
          <h4 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
            {selected.name}
          </h4>
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            {selected.role}
          </p>
          <div className="grid grid-cols-1 gap-2 text-xs pt-2">
            <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
              <span className="font-semibold text-slate-900 dark:text-slate-100 block">Primary Inputs</span>
              <span className="text-slate-600 dark:text-slate-300">{selected.inputs}</span>
            </div>
            <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
              <span className="font-semibold text-slate-900 dark:text-slate-100 block">Primary Outputs</span>
              <span className="text-slate-600 dark:text-slate-300">{selected.outputs}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
