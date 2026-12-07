import { ArrowLeft, ArrowRight, Bookmark, CheckCircle2, Play, Save, Volume2, VolumeX } from 'lucide-react';
import { useEffect, useState } from 'react';
import { MathFormula } from '../../components/ui/MathFormula';
import { noteInputSchema } from '../../schemas/validation';
import { useAuth } from '../../services/auth/authContext';
import { getDataProvider } from '../../services/data/dataProvider';
import { useAppStore } from '../../stores/appStore';
import type { Course, Enrollment, Lesson, LessonBlock } from '../../types/domain';
import { CodeEditorPane } from '../programming/CodeEditorPane';
import { runJavaScriptInSandbox, type SandboxRunResult } from '../programming/codeSandbox';
import { BiologyCellLab } from '../studio/simulations/BiologyCellLab';
import { ChemistryAtomLab } from '../studio/simulations/ChemistryAtomLab';
import { MathFractionLab } from '../studio/simulations/MathFractionLab';
import { MathFunctionLab } from '../studio/simulations/MathFunctionLab';
import { PhysicsProjectileLab } from '../studio/simulations/PhysicsProjectileLab';

export function LessonPlayerView() {
  const { profile } = useAuth();
  const dataMode = useAppStore((s) => s.dataMode);
  const selectedCourseId = useAppStore((s) => s.selectedCourseId);
  const selectedLessonId = useAppStore((s) => s.selectedLessonId);
  const navigate = useAppStore((s) => s.navigate);
  const pushToast = useAppStore((s) => s.pushToast);

  const [course, setCourse] = useState<Course | null>(null);
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [enrollment, setEnrollment] = useState<Enrollment | null>(null);
  const [activeLessonId, setActiveLessonId] = useState<string | null>(selectedLessonId);
  const [activeSectionIdx, setActiveSectionIdx] = useState(0);
  const [loading, setLoading] = useState(true);

  // Notes & bookmark state
  const [noteText, setNoteText] = useState('');
  const [bookmarked, setBookmarked] = useState(false);
  const [savingNote, setSavingNote] = useState(false);

  // Interactive check & step reveal state
  const [selectedChoice, setSelectedChoice] = useState<Record<string, number>>({});
  const [checkedBlocks, setCheckedBlocks] = useState<Record<string, boolean>>({});
  const [revealedSteps, setRevealedSteps] = useState<Record<string, number>>({});
  const [codeDrafts, setCodeDrafts] = useState<Record<string, string>>({});
  const [codeResults, setCodeResults] = useState<Record<string, SandboxRunResult>>({});
  const [speakingBlockId, setSpeakingBlockId] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const provider = getDataProvider(dataMode);
    setLoading(true);

    provider.listCourses().then(async (allCourses) => {
      if (cancelled) return;
      const targetCourse =
        allCourses.find((c) => c.id === selectedCourseId) ?? allCourses[0] ?? null;
      setCourse(targetCourse);
      if (!targetCourse) {
        setLoading(false);
        return;
      }

      const [courseLessons, enrollments] = await Promise.all([
        provider.listLessons(targetCourse.id),
        profile ? provider.listEnrollments(profile.uid) : Promise.resolve([]),
      ]);
      if (cancelled) return;
      setLessons(courseLessons);
      const enr = enrollments.find((e) => e.courseId === targetCourse.id) ?? null;
      setEnrollment(enr);

      const initialLessonId =
        (selectedLessonId && courseLessons.some((l) => l.id === selectedLessonId)
          ? selectedLessonId
          : enr?.lastLessonId && courseLessons.some((l) => l.id === enr.lastLessonId)
          ? enr.lastLessonId
          : courseLessons[0]?.id) ?? null;
      setActiveLessonId(initialLessonId);
      setActiveSectionIdx(enr?.lastLessonId === initialLessonId ? enr?.lastSectionIndex ?? 0 : 0);
      setLoading(false);
    });

    return () => {
      cancelled = true;
    };
  }, [selectedCourseId, selectedLessonId, dataMode, profile]);

  const activeLesson = lessons.find((l) => l.id === activeLessonId) ?? lessons[0] ?? null;
  const blocks = activeLesson?.blocks ?? [];

  useEffect(() => {
    if (!profile || !activeLesson) {
      setNoteText('');
      setBookmarked(false);
      return;
    }
    let cancelled = false;
    getDataProvider(dataMode)
      .getLessonNote(profile.uid, activeLesson.id)
      .then((note) => {
        if (cancelled) return;
        setNoteText(note?.content ?? '');
        setBookmarked(note?.bookmarked ?? false);
      })
      .catch(() => null);
    return () => {
      cancelled = true;
    };
  }, [profile, activeLesson?.id, dataMode]);

  const persistProgress = async (lessonId: string, sectionIndex: number, markCompleted: boolean) => {
    if (!profile || !course) return;
    try {
      const updated = await getDataProvider(dataMode).updateLessonProgress({
        userId: profile.uid,
        courseId: course.id,
        lessonId,
        sectionIndex,
        markCompleted,
        totalLessons: Math.max(1, lessons.length),
      });
      setEnrollment(updated);
      if (markCompleted) {
        pushToast('success', 'Lesson marked complete and progress saved.');
      }
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'Unable to save progress.');
    }
  };

  const handleSaveNote = async (toggleBookmark?: boolean) => {
    if (!profile || !course || !activeLesson) {
      pushToast('info', 'Sign in or enter Local Sandbox to save notes and bookmarks.');
      return;
    }
    const nextBookmark = toggleBookmark !== undefined ? toggleBookmark : bookmarked;
    const parsed = noteInputSchema.safeParse({ content: noteText, bookmarked: nextBookmark });
    if (!parsed.success) {
      pushToast('error', parsed.error.issues[0]?.message ?? 'Invalid note content.');
      return;
    }
    setSavingNote(true);
    try {
      await getDataProvider(dataMode).saveLessonNote({
        id: `${profile.uid}_${activeLesson.id}`,
        userId: profile.uid,
        courseId: course.id,
        lessonId: activeLesson.id,
        content: parsed.data.content,
        bookmarked: parsed.data.bookmarked,
      });
      setBookmarked(nextBookmark);
      pushToast('success', toggleBookmark !== undefined ? 'Bookmark updated.' : 'Study note saved.');
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'Could not save note.');
    } finally {
      setSavingNote(false);
    }
  };

  const toggleSpeech = (block: LessonBlock) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      pushToast('info', 'Browser speech synthesis is unavailable on this device.');
      return;
    }
    window.speechSynthesis.cancel();
    if (speakingBlockId === block.id) {
      setSpeakingBlockId(null);
      return;
    }
    const text = block.videoTranscript || block.body || block.title;
    const utter = new SpeechSynthesisUtterance(text);
    utter.onend = () => setSpeakingBlockId(null);
    setSpeakingBlockId(block.id);
    window.speechSynthesis.speak(utter);
  };

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10">
        <div className="h-96 rounded-xl bg-slate-200/60 dark:bg-slate-800/60 animate-pulse" />
      </div>
    );
  }

  if (!course || !activeLesson) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-12 text-center space-y-4">
        <h1 className="font-display text-2xl font-bold">No lesson selected</h1>
        <button
          type="button"
          onClick={() => navigate('catalog')}
          className="px-4 py-2 rounded-lg bg-sky-600 text-white text-sm font-medium"
        >
          Browse Course Catalog
        </button>
      </div>
    );
  }

  const currentLessonIdx = lessons.findIndex((l) => l.id === activeLesson.id);
  const prevLesson = currentLessonIdx > 0 ? lessons[currentLessonIdx - 1] : null;
  const nextLesson = currentLessonIdx < lessons.length - 1 ? lessons[currentLessonIdx + 1] : null;
  const isCompleted = enrollment?.completedLessonIds.includes(activeLesson.id) ?? false;

  const renderBlock = (block: LessonBlock) => {
    switch (block.type) {
      case 'prose':
        return (
          <p className="text-base text-slate-700 dark:text-slate-300 leading-relaxed max-w-3xl">
            {block.body}
          </p>
        );
      case 'formula':
        return (
          <div className="space-y-3">
            {block.latex && (
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 overflow-x-auto">
                <MathFormula latex={block.latex} />
              </div>
            )}
            {block.body && (
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                {block.body}
              </p>
            )}
          </div>
        );
      case 'example': {
        const steps = block.steps ?? [];
        const shownCount = revealedSteps[block.id] ?? 1;
        return (
          <div className="space-y-3">
            <ol className="space-y-2">
              {steps.slice(0, shownCount).map((step, i) => (
                <li
                  key={i}
                  className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-sm text-slate-800 dark:text-slate-200"
                >
                  <span className="font-mono font-semibold text-sky-700 dark:text-sky-400 mr-2">
                    Step {i + 1}.
                  </span>
                  {step}
                </li>
              ))}
            </ol>
            {shownCount < steps.length && (
              <button
                type="button"
                onClick={() =>
                  setRevealedSteps((prev) => ({ ...prev, [block.id]: shownCount + 1 }))
                }
                className="px-3.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                Reveal Next Step ({shownCount}/{steps.length})
              </button>
            )}
          </div>
        );
      }
      case 'video':
        return (
          <div className="p-5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
                Narrated Concept Walkthrough · Duration {block.videoDurationLabel ?? '03:30'}
              </span>
              <button
                type="button"
                onClick={() => toggleSpeech(block)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-sky-500 text-white dark:text-slate-950 text-xs font-medium"
              >
                {speakingBlockId === block.id ? (
                  <>
                    <VolumeX className="w-3.5 h-3.5" aria-hidden="true" /> Stop Audio
                  </>
                ) : (
                  <>
                    <Volume2 className="w-3.5 h-3.5" aria-hidden="true" /> Listen to Narration
                  </>
                )}
              </button>
            </div>
            <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
              {block.videoTranscript}
            </p>
          </div>
        );
      case 'simulation':
        return (
          <div className="space-y-3">
            {block.body && (
              <p className="text-sm text-slate-600 dark:text-slate-400">{block.body}</p>
            )}
            {block.simulationKind === 'math-function' && <MathFunctionLab />}
            {block.simulationKind === 'math-fraction' && <MathFractionLab />}
            {block.simulationKind === 'physics-projectile' && <PhysicsProjectileLab />}
            {block.simulationKind === 'chemistry-atom' && <ChemistryAtomLab />}
            {block.simulationKind === 'biology-cell' && <BiologyCellLab />}
          </div>
        );
      case 'code': {
        const draft = codeDrafts[block.id] ?? block.starterCode ?? '';
        const res = codeResults[block.id];
        return (
          <div className="space-y-3">
            <CodeEditorPane
              value={draft}
              language={block.codeLanguage ?? 'javascript'}
              onChange={(next) => setCodeDrafts((prev) => ({ ...prev, [block.id]: next }))}
              minHeight="180px"
            />
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={async () => {
                  const runRes = await runJavaScriptInSandbox(draft);
                  setCodeResults((prev) => ({ ...prev, [block.id]: runRes }));
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-xs font-medium"
              >
                <Play className="w-3.5 h-3.5" aria-hidden="true" />
                Run Code
              </button>
              {block.expectedOutput && (
                <span className="text-xs text-slate-500 font-mono">
                  Expected: {block.expectedOutput.replace(/\n/g, ' | ')}
                </span>
              )}
            </div>
            {res && (
              <pre className="p-3 rounded-lg bg-slate-950 text-slate-100 text-xs font-mono overflow-x-auto">
                {res.error ? `Error: ${res.error}` : res.stdout.join('\n') || '(no output)'}
              </pre>
            )}
          </div>
        );
      }
      case 'check': {
        const chosen = selectedChoice[block.id];
        const submitted = checkedBlocks[block.id] ?? false;
        const isCorrect = chosen === block.correctIndex;
        return (
          <div className="space-y-4">
            <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
              {block.questionPrompt}
            </p>
            <div className="space-y-2">
              {(block.options ?? []).map((opt, idx) => (
                <label
                  key={idx}
                  className={`flex items-center gap-3 p-3 rounded-lg border cursor-pointer text-sm ${
                    chosen === idx
                      ? 'border-sky-600 bg-sky-50/50 dark:bg-sky-950/30'
                      : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/40'
                  }`}
                >
                  <input
                    type="radio"
                    name={`check-${block.id}`}
                    checked={chosen === idx}
                    onChange={() => setSelectedChoice((prev) => ({ ...prev, [block.id]: idx }))}
                  />
                  <span>{opt}</span>
                </label>
              ))}
            </div>
            <button
              type="button"
              disabled={chosen === undefined}
              onClick={() => setCheckedBlocks((prev) => ({ ...prev, [block.id]: true }))}
              className="px-4 py-2 rounded-lg bg-slate-900 dark:bg-sky-500 text-white dark:text-slate-950 text-xs font-medium disabled:opacity-40"
            >
              Check Answer
            </button>
            {submitted && (
              <div
                className={`p-3 rounded-lg border text-xs leading-relaxed ${
                  isCorrect
                    ? 'border-emerald-200 dark:border-emerald-900/50 bg-emerald-50/70 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-200'
                    : 'border-amber-200 dark:border-amber-900/50 bg-amber-50/70 dark:bg-amber-950/30 text-amber-800 dark:text-amber-200'
                }`}
              >
                <strong className="block mb-1">{isCorrect ? 'Correct!' : 'Not quite — try reviewing the reasoning:'}</strong>
                {block.explanation}
              </div>
            )}
          </div>
        );
      }
      case 'summary':
        return (
          <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-2">
            <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">{block.body}</p>
          </div>
        );
      default:
        return null;
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
      {/* Left Syllabus & Notes */}
      <aside className="lg:col-span-3 space-y-5">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3">
          <button
            type="button"
            onClick={() => navigate('catalog')}
            className="text-xs font-medium text-sky-700 dark:text-sky-400 hover:underline inline-flex items-center gap-1"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" /> Back to Catalog
          </button>
          <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
            {course.title}
          </h2>
          {enrollment && (
            <div className="space-y-1">
              <div className="flex justify-between text-xs text-slate-500 tabular-nums">
                <span>Course Progress</span>
                <span>{enrollment.progressPercent}%</span>
              </div>
              <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                <div
                  className="h-full bg-sky-600 transition-all"
                  style={{ width: `${enrollment.progressPercent}%` }}
                />
              </div>
            </div>
          )}

          <ul className="space-y-1 pt-2 border-t border-slate-200 dark:border-slate-800">
            {lessons.map((les) => {
              const active = les.id === activeLesson.id;
              const done = enrollment?.completedLessonIds.includes(les.id);
              return (
                <li key={les.id}>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveLessonId(les.id);
                      setActiveSectionIdx(0);
                      void persistProgress(les.id, 0, false);
                    }}
                    className={`w-full text-left px-3 py-2 rounded-lg text-xs flex items-center justify-between gap-2 ${
                      active
                        ? 'bg-sky-50 dark:bg-sky-950/40 text-sky-800 dark:text-sky-200 font-semibold'
                        : 'text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    <span className="truncate">{les.title}</span>
                    {done && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />}
                  </button>
                </li>
              );
            })}
          </ul>
        </div>

        {/* Personal Study Notes */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
              Personal Notes
            </h3>
            <button
              type="button"
              onClick={() => handleSaveNote(!bookmarked)}
              aria-pressed={bookmarked}
              className={`inline-flex items-center gap-1 text-xs font-medium ${
                bookmarked ? 'text-amber-600 dark:text-amber-400' : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <Bookmark className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{bookmarked ? 'Bookmarked' : 'Bookmark'}</span>
            </button>
          </div>

          <textarea
            rows={5}
            value={noteText}
            onChange={(e) => setNoteText(e.target.value)}
            placeholder="Write key formulas, questions, or reminders for this lesson..."
            aria-label="Lesson study notes"
            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-2.5 text-xs"
          />

          <button
            type="button"
            disabled={savingNote}
            onClick={() => handleSaveNote()}
            className="w-full inline-flex items-center justify-center gap-1.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <Save className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{savingNote ? 'Saving...' : 'Save Note'}</span>
          </button>
        </div>
      </aside>

      {/* Main Lesson Content */}
      <main className="lg:col-span-9 space-y-6">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span>{activeLesson.unitTitle}</span>
            <span className="tabular-nums">{activeLesson.estimatedMinutes ?? 20} min</span>
          </div>

          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-100">
            {activeLesson.title}
          </h1>

          {activeLesson.summary && (
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              {activeLesson.summary}
            </p>
          )}

          {activeLesson.objectives && activeLesson.objectives.length > 0 && (
            <div className="pt-3 border-t border-slate-200 dark:border-slate-800">
              <h2 className="text-xs font-semibold text-slate-900 dark:text-slate-100 mb-2">
                Learning Objectives
              </h2>
              <ul className="list-disc list-inside space-y-1 text-xs sm:text-sm text-slate-600 dark:text-slate-300">
                {activeLesson.objectives.map((obj, idx) => (
                  <li key={idx}>{obj}</li>
                ))}
              </ul>
            </div>
          )}

          {/* Section Navigation */}
          {blocks.length > 1 && (
            <div className="flex items-center gap-1.5 overflow-x-auto pt-3 border-t border-slate-200 dark:border-slate-800">
              {blocks.map((blk, idx) => (
                <button
                  key={blk.id}
                  type="button"
                  onClick={() => {
                    setActiveSectionIdx(idx);
                    void persistProgress(activeLesson.id, idx, false);
                  }}
                  className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap transition-colors ${
                    activeSectionIdx === idx
                      ? 'bg-slate-900 dark:bg-sky-500 text-white dark:text-slate-950'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {idx + 1}. {blk.title}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Active Section Stage */}
        {blocks[activeSectionIdx] && (
          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
                {blocks[activeSectionIdx].title}
              </h2>
              <span className="text-xs text-slate-500 tabular-nums">
                Section {activeSectionIdx + 1} of {blocks.length}
              </span>
            </div>

            {renderBlock(blocks[activeSectionIdx])}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-slate-200 dark:border-slate-800">
              <button
                type="button"
                disabled={activeSectionIdx <= 0}
                onClick={() => {
                  const next = activeSectionIdx - 1;
                  setActiveSectionIdx(next);
                  void persistProgress(activeLesson.id, next, false);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium disabled:opacity-40"
              >
                <ArrowLeft className="w-3.5 h-3.5" /> Previous Section
              </button>

              {activeSectionIdx < blocks.length - 1 ? (
                <button
                  type="button"
                  onClick={() => {
                    const next = activeSectionIdx + 1;
                    setActiveSectionIdx(next);
                    void persistProgress(activeLesson.id, next, false);
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-xs font-medium"
                >
                  Next Section <ArrowRight className="w-3.5 h-3.5" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => persistProgress(activeLesson.id, activeSectionIdx, true)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{isCompleted ? 'Lesson Completed' : 'Complete Lesson'}</span>
                </button>
              )}
            </div>
          </section>
        )}

        {/* Lesson-to-Lesson Navigation */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          {prevLesson ? (
            <button
              type="button"
              onClick={() => {
                setActiveLessonId(prevLesson.id);
                setActiveSectionIdx(0);
              }}
              className="text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-sky-600 inline-flex items-center gap-1"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Previous Lesson: {prevLesson.title}
            </button>
          ) : (
            <span />
          )}

          {nextLesson ? (
            <button
              type="button"
              onClick={() => {
                setActiveLessonId(nextLesson.id);
                setActiveSectionIdx(0);
              }}
              className="text-xs font-medium text-sky-700 dark:text-sky-400 hover:underline inline-flex items-center gap-1"
            >
              Next Lesson: {nextLesson.title} <ArrowRight className="w-3.5 h-3.5" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => navigate('assessment', { courseId: course.id })}
              className="text-xs font-medium text-sky-700 dark:text-sky-400 hover:underline inline-flex items-center gap-1"
            >
              Proceed to Course Assessment <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </main>
    </div>
  );
}
