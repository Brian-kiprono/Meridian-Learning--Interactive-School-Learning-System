import { ArrowDown, ArrowUp, CheckCircle2, Clock, HelpCircle, RotateCcw, XCircle } from 'lucide-react';
import { useEffect, useState } from 'react';
import { MathFormula } from '../../components/ui/MathFormula';
import { useAuth } from '../../services/auth/authContext';
import { getDataProvider } from '../../services/data/dataProvider';
import { useAppStore } from '../../stores/appStore';
import type { Assessment, AssessmentAttempt, Question } from '../../types/domain';
import { gradeAssessment, type GradedAssessmentSummary, type QuestionResponse } from './scoring';

function shuffledInitialOrder(items: string[]): string[] {
  if (items.length <= 1) return items;
  return [...items.slice(1), items[0]];
}

export function AssessmentView() {
  const { profile } = useAuth();
  const dataMode = useAppStore((s) => s.dataMode);
  const selectedCourseId = useAppStore((s) => s.selectedCourseId);
  const pushToast = useAppStore((s) => s.pushToast);

  const [assessments, setAssessments] = useState<Assessment[]>([]);
  const [activeId, setActiveId] = useState<string>('');
  const [responses, setResponses] = useState<Record<string, QuestionResponse>>({});
  const [revealedHints, setRevealedHints] = useState<Record<string, boolean>>({});
  const [summary, setSummary] = useState<GradedAssessmentSummary | null>(null);
  const [attempts, setAttempts] = useState<AssessmentAttempt[]>([]);
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const provider = getDataProvider(dataMode);
    provider.listAssessments().then((list) => {
      setAssessments(list);
      const preferred =
        list.find((a) => a.courseId === selectedCourseId) ?? list[0];
      if (preferred) {
        setActiveId(preferred.id);
      }
    });
    if (profile) {
      provider.listAttempts(profile.uid).then(setAttempts).catch(() => null);
    }
  }, [dataMode, selectedCourseId, profile]);

  const assessment = assessments.find((a) => a.id === activeId) ?? assessments[0] ?? null;

  useEffect(() => {
    if (!assessment) return;
    const init: Record<string, QuestionResponse> = {};
    for (const q of assessment.questions) {
      if (q.type === 'ordering' && q.correctOrder) {
        init[q.id] = { kind: 'order', items: shuffledInitialOrder(q.correctOrder) };
      }
    }
    setResponses(init);
    setSummary(null);
    setRevealedHints({});
    setSecondsLeft(assessment.timeLimitMinutes ? assessment.timeLimitMinutes * 60 : null);
  }, [assessment?.id]);

  useEffect(() => {
    if (secondsLeft === null || secondsLeft <= 0 || summary) return;
    const id = window.setInterval(() => {
      setSecondsLeft((s) => (s !== null && s > 0 ? s - 1 : 0));
    }, 1000);
    return () => clearInterval(id);
  }, [secondsLeft, summary]);

  const handleSubmit = async () => {
    if (!assessment) return;
    setSubmitting(true);
    const graded = gradeAssessment(assessment, responses);
    setSummary(graded);

    if (profile) {
      try {
        const saved = await getDataProvider(dataMode).submitAttempt({
          id: `att-${Date.now()}`,
          userId: profile.uid,
          assessmentId: assessment.id,
          courseId: assessment.courseId,
          scorePercent: graded.scorePercent,
          earnedPoints: graded.earnedPoints,
          totalPoints: graded.totalPoints,
          status: 'submitted',
        });
        setAttempts((prev) => [saved, ...prev]);
        pushToast('success', `Assessment scored (${graded.scorePercent}%) and saved.`);
      } catch (err) {
        pushToast('error', err instanceof Error ? err.message : 'Score calculated, but cloud save failed.');
      }
    } else {
      pushToast('info', `Scored ${graded.scorePercent}%. Sign in or enter Local Sandbox to save attempts.`);
    }
    setSubmitting(false);
  };

  const resetAttempt = () => {
    if (!assessment) return;
    const init: Record<string, QuestionResponse> = {};
    for (const q of assessment.questions) {
      if (q.type === 'ordering' && q.correctOrder) {
        init[q.id] = { kind: 'order', items: shuffledInitialOrder(q.correctOrder) };
      }
    }
    setResponses(init);
    setSummary(null);
    setSecondsLeft(assessment.timeLimitMinutes ? assessment.timeLimitMinutes * 60 : null);
  };

  const renderQuestionInput = (q: Question) => {
    const resp = responses[q.id];
    const disabled = Boolean(summary);

    if (q.type === 'multiple-choice' || q.type === 'true-false') {
      const selected = resp?.kind === 'indices' ? resp.indices[0] : undefined;
      return (
        <div className="space-y-2">
          {(q.options ?? []).map((opt, idx) => (
            <label
              key={idx}
              className={`flex items-center gap-3 p-3 rounded-lg border text-sm ${
                disabled ? 'cursor-default' : 'cursor-pointer'
              } ${
                selected === idx
                  ? 'border-sky-600 bg-sky-50/50 dark:bg-sky-950/30'
                  : 'border-slate-200 dark:border-slate-800'
              }`}
            >
              <input
                type="radio"
                disabled={disabled}
                name={`q-${q.id}`}
                checked={selected === idx}
                onChange={() =>
                  setResponses((prev) => ({ ...prev, [q.id]: { kind: 'indices', indices: [idx] } }))
                }
              />
              <span>{opt}</span>
            </label>
          ))}
        </div>
      );
    }

    if (q.type === 'multiple-select') {
      const selected = resp?.kind === 'indices' ? resp.indices : [];
      return (
        <div className="space-y-2">
          {(q.options ?? []).map((opt, idx) => {
            const checked = selected.includes(idx);
            return (
              <label
                key={idx}
                className={`flex items-center gap-3 p-3 rounded-lg border text-sm ${
                  disabled ? 'cursor-default' : 'cursor-pointer'
                } ${
                  checked
                    ? 'border-sky-600 bg-sky-50/50 dark:bg-sky-950/30'
                    : 'border-slate-200 dark:border-slate-800'
                }`}
              >
                <input
                  type="checkbox"
                  disabled={disabled}
                  checked={checked}
                  onChange={() => {
                    const next = checked
                      ? selected.filter((i) => i !== idx)
                      : [...selected, idx];
                    setResponses((prev) => ({ ...prev, [q.id]: { kind: 'indices', indices: next } }));
                  }}
                />
                <span>{opt}</span>
              </label>
            );
          })}
        </div>
      );
    }

    if (q.type === 'numerical') {
      const val = resp?.kind === 'number' ? resp.value : '';
      return (
        <input
          type="number"
          step="any"
          disabled={disabled}
          value={val}
          onChange={(e) =>
            setResponses((prev) => ({ ...prev, [q.id]: { kind: 'number', value: e.target.value } }))
          }
          placeholder="Enter numerical value..."
          className="w-60 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm tabular-nums"
        />
      );
    }

    if (q.type === 'fill-blank' || q.type === 'short-answer') {
      const text = resp?.kind === 'text' ? resp.text : '';
      return q.type === 'short-answer' ? (
        <textarea
          rows={3}
          disabled={disabled}
          value={text}
          onChange={(e) =>
            setResponses((prev) => ({ ...prev, [q.id]: { kind: 'text', text: e.target.value } }))
          }
          placeholder="Write your concise explanation..."
          className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
        />
      ) : (
        <input
          type="text"
          disabled={disabled}
          value={text}
          onChange={(e) =>
            setResponses((prev) => ({ ...prev, [q.id]: { kind: 'text', text: e.target.value } }))
          }
          placeholder="Fill in the missing term..."
          className="w-72 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
        />
      );
    }

    if (q.type === 'ordering') {
      const items = resp?.kind === 'order' ? resp.items : q.correctOrder ?? [];
      const move = (idx: number, dir: -1 | 1) => {
        const target = idx + dir;
        if (target < 0 || target >= items.length) return;
        const copy = [...items];
        const tmp = copy[idx];
        copy[idx] = copy[target];
        copy[target] = tmp;
        setResponses((prev) => ({ ...prev, [q.id]: { kind: 'order', items: copy } }));
      };
      return (
        <ul className="space-y-2">
          {items.map((item, idx) => (
            <li
              key={item}
              className="flex items-center justify-between gap-3 p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-sm"
            >
              <span>
                <span className="font-mono text-xs text-slate-500 mr-2">{idx + 1}.</span>
                {item}
              </span>
              {!disabled && (
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => move(idx, -1)}
                    aria-label="Move step up"
                    className="p-1 rounded border border-slate-300 dark:border-slate-700 disabled:opacity-30"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === items.length - 1}
                    onClick={() => move(idx, 1)}
                    aria-label="Move step down"
                    className="p-1 rounded border border-slate-300 dark:border-slate-700 disabled:opacity-30"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>
      );
    }

    return null;
  };

  if (!assessment) return null;

  const mins = secondsLeft !== null ? Math.floor(secondsLeft / 60) : null;
  const secs = secondsLeft !== null ? secondsLeft % 60 : null;

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold text-slate-900 dark:text-slate-100">
            Quizzes & Mastery Assessments
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Formative explanations, hints on demand, and topic gap diagnostics stored to your learning record.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {assessments.map((a) => (
            <button
              key={a.id}
              type="button"
              onClick={() => setActiveId(a.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium ${
                a.id === assessment.id
                  ? 'bg-slate-900 dark:bg-sky-500 text-white dark:text-slate-950'
                  : 'border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300'
              }`}
            >
              {a.title.split(':')[0]}
            </button>
          ))}
        </div>
      </div>

      {/* Header Card */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="text-xs text-slate-500 dark:text-slate-400 capitalize">
            {assessment.kind} · {assessment.questions.length} questions · Retakes {assessment.retakesAllowed ? 'Allowed' : 'Restricted'}
          </div>
          <h2 className="font-display text-xl font-semibold text-slate-900 dark:text-slate-100">
            {assessment.title}
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-300">{assessment.description}</p>
        </div>

        {mins !== null && secs !== null && (
          <div className="inline-flex items-center gap-2 px-3 py-2 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-mono tabular-nums">
            <Clock className="w-4 h-4 text-sky-600 dark:text-sky-400" aria-hidden="true" />
            <span>
              {String(mins).padStart(2, '0')}:{String(secs).padStart(2, '0')}
            </span>
          </div>
        )}
      </div>

      {/* Result Banner */}
      {summary && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Assessment Summary
              </span>
              <h3 className="font-display text-2xl font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                Score: {summary.scorePercent}% ({summary.earnedPoints} / {summary.totalPoints} pts)
              </h3>
            </div>
            {assessment.retakesAllowed && (
              <button
                type="button"
                onClick={resetAttempt}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                Retake Assessment
              </button>
            )}
          </div>
          {summary.topicsToReview.length > 0 && (
            <p className="text-xs text-slate-600 dark:text-slate-300">
              Suggested concepts to revisit: <strong className="font-semibold">{summary.topicsToReview.join(', ')}</strong>
            </p>
          )}
        </div>
      )}

      {/* Question List */}
      <div className="space-y-4">
        {assessment.questions.map((q, idx) => {
          const gradedItem = summary?.results.find((r) => r.questionId === q.id);
          return (
            <section
              key={q.id}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                <span>
                  Question {idx + 1} · {q.topicTag}
                </span>
                <span className="tabular-nums font-mono">{q.points} pts</span>
              </div>

              <h3 className="text-base font-medium text-slate-900 dark:text-slate-100">
                {q.prompt}
              </h3>

              {q.latex && (
                <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                  <MathFormula latex={q.latex} displayMode={false} />
                </div>
              )}

              {renderQuestionInput(q)}

              {!summary && q.hint && (
                <div>
                  <button
                    type="button"
                    onClick={() => setRevealedHints((p) => ({ ...p, [q.id]: !p[q.id] }))}
                    className="inline-flex items-center gap-1 text-xs font-medium text-sky-700 dark:text-sky-400 hover:underline"
                  >
                    <HelpCircle className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{revealedHints[q.id] ? 'Hide Hint' : 'Need a Hint?'}</span>
                  </button>
                  {revealedHints[q.id] && (
                    <p className="mt-2 text-xs text-slate-600 dark:text-slate-300 p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                      {q.hint}
                    </p>
                  )}
                </div>
              )}

              {gradedItem && (
                <div
                  className={`p-3.5 rounded-lg border text-xs leading-relaxed flex items-start gap-2.5 ${
                    gradedItem.correct
                      ? 'border-emerald-200 dark:border-emerald-900/50 bg-emerald-50/70 dark:bg-emerald-950/30 text-emerald-900 dark:text-emerald-200'
                      : 'border-amber-200 dark:border-amber-900/50 bg-amber-50/70 dark:bg-amber-950/30 text-amber-900 dark:text-amber-200'
                  }`}
                >
                  {gradedItem.correct ? (
                    <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600" />
                  ) : (
                    <XCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
                  )}
                  <div>
                    <strong className="block mb-0.5">
                      {gradedItem.correct ? 'Correct' : 'Review Explanation'} ({gradedItem.earnedPoints}/{gradedItem.maxPoints} pts)
                    </strong>
                    <span>{gradedItem.explanation}</span>
                  </div>
                </div>
              )}
            </section>
          );
        })}
      </div>

      {!summary && (
        <div className="flex justify-end">
          <button
            type="button"
            disabled={submitting}
            onClick={handleSubmit}
            className="px-6 py-2.5 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-sm font-medium transition-colors"
          >
            {submitting ? 'Submitting...' : 'Submit Assessment'}
          </button>
        </div>
      )}

      {/* Attempt History */}
      {attempts.length > 0 && (
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-3">
          <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
            Recorded Assessment History
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                <tr>
                  <th className="py-2 pr-4">Assessment</th>
                  <th className="py-2 pr-4 text-right">Score</th>
                  <th className="py-2 pr-4 text-right">Points</th>
                  <th className="py-2">Submitted</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 tabular-nums">
                {attempts.slice(0, 8).map((att) => (
                  <tr key={att.id}>
                    <td className="py-2.5 pr-4 font-medium">{att.assessmentId}</td>
                    <td className="py-2.5 pr-4 text-right font-mono">{att.scorePercent}%</td>
                    <td className="py-2.5 pr-4 text-right font-mono">
                      {att.earnedPoints}/{att.totalPoints}
                    </td>
                    <td className="py-2.5 text-slate-500">
                      {new Date(att.submittedAt).toLocaleDateString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
