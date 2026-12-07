import { AlertCircle, CheckCircle2, HelpCircle, Play, RotateCcw } from 'lucide-react';
import { useState } from 'react';
import { CodeEditorPane } from './CodeEditorPane';
import { runJavaScriptInSandbox, type SandboxRunResult } from './codeSandbox';

interface CodingExercise {
  id: string;
  title: string;
  language: 'javascript' | 'python' | 'html';
  difficulty: string;
  instructions: string;
  hint: string;
  starterCode: string;
  expectedOutput: string;
}

const EXERCISES: CodingExercise[] = [
  {
    id: 'ex-js-moving-avg',
    title: '01. Running Average Accumulator',
    language: 'javascript',
    difficulty: 'Intermediate',
    instructions:
      'Complete movingAverage(nums) so it returns the arithmetic mean rounded to 2 decimal places, or 0 for an empty array.',
    hint: 'Use Array.prototype.reduce to sum elements and guard against nums.length === 0.',
    starterCode: `function movingAverage(nums) {\n  if (!Array.isArray(nums) || nums.length === 0) return 0;\n  const sum = nums.reduce((acc, n) => acc + n, 0);\n  return Number((sum / nums.length).toFixed(2));\n}\n\nconsole.log('Sample A:', movingAverage([10, 20, 30, 40]));\nconsole.log('Empty:', movingAverage([]));`,
    expectedOutput: 'Sample A: 25\nEmpty: 0',
  },
  {
    id: 'ex-js-binary-search',
    title: '02. Binary Search Index Finder',
    language: 'javascript',
    difficulty: 'Advanced',
    instructions:
      'Implement binarySearch(sortedArr, target) returning the target index in O(log n) time, or -1 if absent.',
    hint: 'Maintain low and high pointers and update mid = Math.floor((low + high) / 2).',
    starterCode: `function binarySearch(arr, target) {\n  let low = 0;\n  let high = arr.length - 1;\n  while (low <= high) {\n    const mid = Math.floor((low + high) / 2);\n    if (arr[mid] === target) return mid;\n    if (arr[mid] < target) low = mid + 1;\n    else high = mid - 1;\n  }\n  return -1;\n}\n\nconsole.log('Index of 14:', binarySearch([2, 5, 8, 14, 21, 34], 14));\nconsole.log('Missing 9:', binarySearch([2, 5, 8, 14, 21, 34], 9));`,
    expectedOutput: 'Index of 14: 3\nMissing 9: -1',
  },
  {
    id: 'ex-html-card',
    title: '03. Semantic HTML & CSS Component',
    language: 'html',
    difficulty: 'Foundations',
    instructions:
      'Edit the semantic HTML markup and inline stylesheet below to preview inside a script-disabled sandboxed iframe.',
    hint: 'Keep layout spacing balanced using CSS padding and border-radius.',
    starterCode: `<style>\n  body { font-family: system-ui, sans-serif; padding: 16px; color: #0f172a; }\n  .card { border: 1px solid #cbd5e1; border-radius: 10px; padding: 16px; }\n  h2 { margin: 0 0 8px; font-size: 18px; }\n</style>\n<article class="card">\n  <h2>Meridian Lab Report</h2>\n  <p>Gravity on Mars is approximately 3.71 m/s².</p>\n</article>`,
    expectedOutput: 'Rendered HTML preview',
  },
  {
    id: 'ex-py-primes',
    title: '04. Python Sieve Practice (Remote Runner Optional)',
    language: 'python',
    difficulty: 'Intermediate',
    instructions:
      'Write a Python function primes_up_to(n) returning all prime numbers <= n. Requires VITE_CODE_RUNNER_API_URL for live remote execution.',
    hint: 'Check divisibility up to int(n ** 0.5) + 1.',
    starterCode: `def primes_up_to(n):\n    primes = []\n    for num in range(2, n + 1):\n        if all(num % d != 0 for d in range(2, int(num ** 0.5) + 1)):\n            primes.append(num)\n    return primes\n\nprint(primes_up_to(20))`,
    expectedOutput: '[2, 3, 5, 7, 11, 13, 17, 19]',
  },
];

export function ProgrammingLabView() {
  const [selectedId, setSelectedId] = useState(EXERCISES[0].id);
  const exercise = EXERCISES.find((e) => e.id === selectedId) ?? EXERCISES[0];

  const [codeByExercise, setCodeByExercise] = useState<Record<string, string>>(() =>
    Object.fromEntries(EXERCISES.map((ex) => [ex.id, ex.starterCode])),
  );
  const [showHint, setShowHint] = useState(false);
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState<SandboxRunResult | null>(null);

  const code = codeByExercise[exercise.id] ?? exercise.starterCode;
  const remoteRunnerUrl = import.meta.env.VITE_CODE_RUNNER_API_URL as string | undefined;

  const handleRun = async () => {
    setResult(null);
    if (exercise.language === 'javascript') {
      setRunning(true);
      const res = await runJavaScriptInSandbox(code);
      setResult(res);
      setRunning(false);
      return;
    }

    if (exercise.language === 'html') {
      setResult({
        ok: true,
        stdout: ['HTML rendered in script-disabled iframe sandbox.'],
        durationMs: 1,
      });
      return;
    }

    if (!remoteRunnerUrl) {
      setResult({
        ok: false,
        stdout: [],
        error:
          'Remote execution server for Python/C/Java is not configured (VITE_CODE_RUNNER_API_URL is unset). Never execute untrusted Python/C/Java on the main web server.',
        durationMs: 0,
      });
    }
  };

  const normalizedOut = result?.stdout.join('\n').trim() ?? '';
  const passedExpected =
    exercise.language === 'javascript' &&
    Boolean(result?.ok) &&
    normalizedOut === exercise.expectedOutput.trim();

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div>
        <h1 className="font-display text-3xl font-bold text-slate-900 dark:text-slate-100">
          Programming Laboratory
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
          JavaScript executes inside an isolated browser Web Worker with a 1.5s timeout; HTML renders in a script-disabled iframe; compiled/server languages stay explicitly disabled unless an isolated execution provider is configured.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Exercise List & Instructions */}
        <aside className="lg:col-span-4 space-y-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl divide-y divide-slate-200 dark:divide-slate-800 overflow-hidden">
            {EXERCISES.map((ex) => {
              const active = ex.id === exercise.id;
              return (
                <button
                  key={ex.id}
                  type="button"
                  onClick={() => {
                    setSelectedId(ex.id);
                    setResult(null);
                    setShowHint(false);
                  }}
                  className={`w-full text-left p-4 transition-colors ${
                    active
                      ? 'bg-sky-50/70 dark:bg-sky-950/30'
                      : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                  }`}
                >
                  <div className="font-medium text-sm text-slate-900 dark:text-slate-100">
                    {ex.title}
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 capitalize">
                    {ex.language} · {ex.difficulty}
                  </div>
                </button>
              );
            })}
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
              Instructions
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              {exercise.instructions}
            </p>
            <div className="text-xs space-y-1 pt-2 border-t border-slate-200 dark:border-slate-800">
              <span className="font-semibold text-slate-700 dark:text-slate-300 block">
                Expected Output
              </span>
              <pre className="font-mono p-2.5 rounded bg-slate-100 dark:bg-slate-950 text-slate-800 dark:text-slate-200 overflow-x-auto">
                {exercise.expectedOutput}
              </pre>
            </div>

            <button
              type="button"
              onClick={() => setShowHint((h) => !h)}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-sky-700 dark:text-sky-400 hover:underline"
            >
              <HelpCircle className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{showHint ? 'Hide Hint' : 'Show Hint'}</span>
            </button>
            {showHint && (
              <p className="text-xs text-slate-600 dark:text-slate-300 p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                {exercise.hint}
              </p>
            )}
          </div>
        </aside>

        {/* Right: CodeMirror Editor & Execution Results */}
        <div className="lg:col-span-8 space-y-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs font-mono text-slate-500 dark:text-slate-400 uppercase">
                {exercise.language} editor
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setCodeByExercise((prev) => ({ ...prev, [exercise.id]: exercise.starterCode }));
                    setResult(null);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  Reset Code
                </button>
                <button
                  type="button"
                  disabled={running}
                  onClick={handleRun}
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-xs font-medium"
                >
                  <Play className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>
                    {running
                      ? 'Running...'
                      : exercise.language === 'html'
                      ? 'Render Preview'
                      : 'Run in Sandbox'}
                  </span>
                </button>
              </div>
            </div>

            <CodeEditorPane
              value={code}
              language={exercise.language}
              onChange={(next) => setCodeByExercise((prev) => ({ ...prev, [exercise.id]: next }))}
              minHeight="280px"
            />
          </div>

          {exercise.language === 'html' ? (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-2">
              <div className="text-xs font-medium text-slate-600 dark:text-slate-300">
                Sandboxed HTML Preview (scripts disabled)
              </div>
              <iframe
                title="HTML sandbox preview"
                sandbox=""
                srcDoc={code}
                className="w-full h-44 rounded-lg border border-slate-200 dark:border-slate-800 bg-white"
              />
            </div>
          ) : (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-900 dark:text-slate-100">
                  Execution Output
                </span>
                {result && (
                  <span className="font-mono text-slate-500 tabular-nums">
                    {result.durationMs} ms
                  </span>
                )}
              </div>

              {!result ? (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Run your code to inspect console output and automated test comparison.
                </p>
              ) : (
                <div className="space-y-3">
                  {result.stdout.length > 0 && (
                    <pre className="font-mono text-xs p-3 rounded-lg bg-slate-950 text-slate-100 overflow-x-auto">
                      {result.stdout.join('\n')}
                    </pre>
                  )}
                  {result.error && (
                    <div className="flex items-start gap-2 p-3 rounded-lg border border-rose-200 dark:border-rose-900/50 bg-rose-50 dark:bg-rose-950/30 text-xs text-rose-700 dark:text-rose-300">
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                      <span>{result.error}</span>
                    </div>
                  )}
                  {passedExpected && (
                    <div className="flex items-center gap-2 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                      <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                      <span>Output matches expected test cases.</span>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
