import { ArrowRight, Award, Bookmark, CheckCircle2, ClipboardList, Compass, Upload } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { submissionInputSchema } from '../../schemas/validation';
import { useAuth } from '../../services/auth/authContext';
import { getDataProvider } from '../../services/data/dataProvider';
import { generatePersonalizedRecommendations } from '../../services/recommendations/recommendationEngine';
import { uploadResourceFile } from '../../services/storage/storageService';
import { useAppStore } from '../../stores/appStore';
import type {
  AchievementBadge,
  Assessment,
  AssessmentAttempt,
  Assignment,
  Course,
  Enrollment,
  Lesson,
  LessonNote,
  Subject,
  Submission,
} from '../../types/domain';

export function StudentDashboardView() {
  const { profile, isLocalSandbox } = useAuth();
  const dataMode = useAppStore((s) => s.dataMode);
  const navigate = useAppStore((s) => s.navigate);
  const pushToast = useAppStore((s) => s.pushToast);

  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [lessonsByCourse, setLessonsByCourse] = useState<Record<string, Lesson[]>>({});
  const [enrollments, setEnrollments] = useState<Enrollment[]>([]);
  const [attempts, setAttempts] = useState<AssessmentAttempt[]>([]);
  const [assessments, setAssessments] = useState<Assessment[]>([]);
  const [bookmarks, setBookmarks] = useState<LessonNote[]>([]);
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [mySubmissions, setMySubmissions] = useState<Record<string, Submission | undefined>>({});
  const [loading, setLoading] = useState(true);

  const [activeAssignId, setActiveAssignId] = useState<string | null>(null);
  const [subContent, setSubContent] = useState('');
  const [subAttachment, setSubAttachment] = useState<string | undefined>(undefined);

  useEffect(() => {
    if (!profile) {
      setLoading(false);
      return;
    }
    let cancelled = false;
    const provider = getDataProvider(dataMode);
    setLoading(true);

    Promise.all([
      provider.listSubjects(),
      provider.listCourses(),
      provider.listEnrollments(profile.uid),
      provider.listAttempts(profile.uid),
      provider.listAssessments(),
      provider.listBookmarkedNotes(profile.uid),
      provider.listAssignments(),
    ])
      .then(async ([subjs, crses, enrs, atts, assms, bks, assigns]) => {
        if (cancelled) return;
        setSubjects(subjs);
        setCourses(crses);
        setEnrollments(enrs);
        setAttempts(atts);
        setAssessments(assms);
        setBookmarks(bks);
        setAssignments(assigns);

        const lessonMap: Record<string, Lesson[]> = {};
        await Promise.all(
          crses.slice(0, 6).map(async (c) => {
            lessonMap[c.id] = await provider.listLessons(c.id);
          }),
        );
        if (!cancelled) setLessonsByCourse(lessonMap);

        const subMap: Record<string, Submission | undefined> = {};
        await Promise.all(
          assigns.slice(0, 6).map(async (a) => {
            const subs = await provider.listSubmissions(a.id, profile.uid).catch(() => []);
            subMap[a.id] = subs[0];
          }),
        );
        if (!cancelled) setMySubmissions(subMap);
        setLoading(false);
      })
      .catch(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [profile, dataMode]);

  const completedLessonsCount = useMemo(
    () => enrollments.reduce((sum, e) => sum + e.completedLessonIds.length, 0),
    [enrollments],
  );

  const averageScore = useMemo(() => {
    if (attempts.length === 0) return null;
    const total = attempts.reduce((sum, a) => sum + a.scorePercent, 0);
    return Math.round(total / attempts.length);
  }, [attempts]);

  const recommendations = useMemo(
    () =>
      generatePersonalizedRecommendations({
        courses,
        lessonsByCourse,
        enrollments,
        attempts,
        assessments,
        studyGoalMinutesPerWeek: profile?.studyGoalMinutesPerWeek ?? 120,
      }),
    [courses, lessonsByCourse, enrollments, attempts, assessments, profile?.studyGoalMinutesPerWeek],
  );

  const subjectChartData = useMemo(() => {
    return subjects.map((subj) => {
      const subjCourses = courses.filter((c) => c.subjectId === subj.id);
      const relevantEnrollments = enrollments.filter((e) =>
        subjCourses.some((c) => c.id === e.courseId),
      );
      const avg =
        relevantEnrollments.length > 0
          ? Math.round(
              relevantEnrollments.reduce((s, e) => s + e.progressPercent, 0) /
                relevantEnrollments.length,
            )
          : 0;
      return {
        subject: subj.name.split(' ')[0],
        progress: avg,
      };
    });
  }, [subjects, courses, enrollments]);

  const achievements: AchievementBadge[] = useMemo(
    () => [
      {
        id: 'ach-first-enroll',
        title: 'First Course Enrolled',
        description: 'Begin structured learning in any subject.',
        earned: enrollments.length >= 1,
        progressLabel: `${Math.min(1, enrollments.length)}/1 course`,
      },
      {
        id: 'ach-lesson-1',
        title: 'Concept Explorer',
        description: 'Complete your first interactive lesson.',
        earned: completedLessonsCount >= 1,
        progressLabel: `${Math.min(1, completedLessonsCount)}/1 lesson`,
      },
      {
        id: 'ach-mastery-80',
        title: 'Analytical Precision',
        description: 'Score 80% or higher on a mastery assessment.',
        earned: attempts.some((a) => a.scorePercent >= 80),
        progressLabel: attempts.length > 0 ? `Best: ${Math.max(...attempts.map((a) => a.scorePercent))}%` : 'No attempts yet',
      },
      {
        id: 'ach-notes',
        title: 'Reflective Learner',
        description: 'Bookmark a lesson with study notes.',
        earned: bookmarks.length >= 1,
        progressLabel: `${Math.min(1, bookmarks.length)}/1 bookmark`,
      },
    ],
    [enrollments.length, completedLessonsCount, attempts, bookmarks.length],
  );

  const handleAttachmentUpload = async (e: React.ChangeEvent<HTMLInputElement>, assignId: string) => {
    const file = e.target.files?.[0];
    if (!file || !profile) return;
    try {
      const stored = await uploadResourceFile({
        file,
        kind: 'submission',
        scopeId: assignId,
        userId: profile.uid,
        useCloud: !isLocalSandbox,
      });
      setSubAttachment(stored.name);
      pushToast('success', `Attached ${stored.name} (${stored.provider}).`);
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'Attachment upload failed.');
    }
  };

  const handleAssignmentSubmit = async (assignment: Assignment) => {
    if (!profile) return;
    const parsed = submissionInputSchema.safeParse({
      content: subContent,
      attachmentName: subAttachment,
    });
    if (!parsed.success) {
      pushToast('error', parsed.error.issues[0]?.message ?? 'Invalid submission.');
      return;
    }
    try {
      const saved = await getDataProvider(dataMode).submitAssignment({
        id: `${assignment.id}_${profile.uid}`,
        assignmentId: assignment.id,
        teacherId: assignment.teacherId,
        studentId: profile.uid,
        studentName: profile.displayName,
        content: parsed.data.content,
        attachmentName: parsed.data.attachmentName,
      });
      setMySubmissions((prev) => ({ ...prev, [assignment.id]: saved }));
      setActiveAssignId(null);
      setSubContent('');
      setSubAttachment(undefined);
      pushToast('success', 'Assignment submitted.');
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'Submission failed.');
    }
  };

  if (!profile) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-14 text-center space-y-4">
        <h1 className="font-display text-3xl font-bold text-slate-900 dark:text-slate-100">
          Student Learning Dashboard
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
          Sign in with Google or enter the clearly labeled Local Development Sandbox to view your enrolled courses, personalized recommendations, saved notes, and assessment records.
        </p>
        <button
          type="button"
          onClick={() => navigate('account')}
          className="px-5 py-2.5 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-sm font-medium"
        >
          Sign In or Open Local Sandbox
        </button>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
        <div className="h-32 rounded-xl bg-slate-200/60 dark:bg-slate-800/60 animate-pulse" />
        <div className="h-64 rounded-xl bg-slate-200/60 dark:bg-slate-800/60 animate-pulse" />
      </div>
    );
  }

  const activeEnrollment = enrollments.find((e) => e.progressPercent < 100) ?? enrollments[0];
  const continueCourse = activeEnrollment
    ? courses.find((c) => c.id === activeEnrollment.courseId)
    : courses[0];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-8">
      {/* Header & Continue Action */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
        <div className="space-y-1">
          <div className="text-xs text-slate-500 dark:text-slate-400">
            {isLocalSandbox ? 'Local Sample Student Profile' : 'Authenticated Cloud Student Record'} · Weekly Target: {profile.studyGoalMinutesPerWeek ?? 120} min
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-100">
            Welcome back, {profile.displayName.split(' ')[0]}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            {enrollments.length === 0
              ? 'You have no enrolled courses yet. Choose any course from the catalog to begin.'
              : `You have completed ${completedLessonsCount} lesson${completedLessonsCount === 1 ? '' : 's'} across ${enrollments.length} enrolled course${enrollments.length === 1 ? '' : 's'}.`}
          </p>
        </div>

        {continueCourse && (
          <button
            type="button"
            onClick={() =>
              navigate('lesson', {
                courseId: continueCourse.id,
                lessonId: activeEnrollment?.lastLessonId,
              })
            }
            className="inline-flex items-center gap-2 px-5 py-3 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-sm font-medium shrink-0 self-start lg:self-center"
          >
            <span>{activeEnrollment ? `Resume ${continueCourse.title}` : `Start ${continueCourse.title}`}</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        )}
      </div>

      {/* Measured KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 tabular-nums">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <span className="text-xs text-slate-500 dark:text-slate-400 block">Enrolled Courses</span>
          <span className="font-display text-2xl font-bold text-slate-900 dark:text-slate-100">
            {enrollments.length}
          </span>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <span className="text-xs text-slate-500 dark:text-slate-400 block">Lessons Completed</span>
          <span className="font-display text-2xl font-bold text-slate-900 dark:text-slate-100">
            {completedLessonsCount}
          </span>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <span className="text-xs text-slate-500 dark:text-slate-400 block">Assessment Average</span>
          <span className="font-display text-2xl font-bold text-slate-900 dark:text-slate-100">
            {averageScore !== null ? `${averageScore}%` : 'No attempts'}
          </span>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <span className="text-xs text-slate-500 dark:text-slate-400 block">Saved Bookmarks</span>
          <span className="font-display text-2xl font-bold text-slate-900 dark:text-slate-100">
            {bookmarks.length}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Subject Progress Chart */}
        <section className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
          <div>
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
              Measured Subject Progress
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Calculated directly from completed lessons in your enrolled courses.
            </p>
          </div>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={subjectChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" strokeOpacity={0.2} />
                <XAxis dataKey="subject" tick={{ fontSize: 12 }} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 12 }} unit="%" />
                <Tooltip />
                <Bar dataKey="progress" fill="#0284c7" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        {/* Personalized Rule-Based Recommendations */}
        <section className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
          <div className="flex items-center gap-2">
            <Compass className="w-4 h-4 text-sky-600 dark:text-sky-400" aria-hidden="true" />
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
              Recommended Next Steps
            </h2>
          </div>

          <ul className="divide-y divide-slate-200 dark:divide-slate-800">
            {recommendations.map((rec) => (
              <li key={rec.id} className="py-3 first:pt-0 last:pb-0 space-y-1.5">
                <div className="flex items-start justify-between gap-3">
                  <span className="text-sm font-medium text-slate-900 dark:text-slate-100">
                    {rec.title}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      navigate('lesson', { courseId: rec.courseId, lessonId: rec.lessonId })
                    }
                    className="text-xs font-medium text-sky-700 dark:text-sky-400 hover:underline shrink-0"
                  >
                    Open
                  </button>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  {rec.reason}
                </p>
              </li>
            ))}
          </ul>
        </section>
      </div>

      {/* Assignments & Achievements */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
          <div className="flex items-center gap-2">
            <ClipboardList className="w-4 h-4 text-sky-600 dark:text-sky-400" aria-hidden="true" />
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
              Published Assignments
            </h2>
          </div>

          {assignments.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-400">
              No assignments published yet.
            </p>
          ) : (
            <ul className="divide-y divide-slate-200 dark:divide-slate-800">
              {assignments.map((assign) => {
                const sub = mySubmissions[assign.id];
                const editing = activeAssignId === assign.id;
                return (
                  <li key={assign.id} className="py-4 first:pt-0 last:pb-0 space-y-3">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                          {assign.title}
                        </h3>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          Max {assign.maxPoints} pts · {assign.dueAt ? `Due ${new Date(assign.dueAt).toLocaleDateString()}` : 'Flexible deadline'}
                        </p>
                      </div>
                      {sub ? (
                        <span className="text-xs font-medium text-emerald-700 dark:text-emerald-400 inline-flex items-center gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                          {sub.status === 'graded' ? `Graded: ${sub.score}/${assign.maxPoints}` : 'Submitted'}
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setActiveAssignId(editing ? null : assign.id)}
                          className="px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-xs font-medium"
                        >
                          {editing ? 'Cancel' : 'Submit Work'}
                        </button>
                      )}
                    </div>

                    {assign.instructions && (
                      <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                        {assign.instructions}
                      </p>
                    )}

                    {sub?.feedback && (
                      <p className="text-xs p-2.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                        <strong>Teacher Feedback:</strong> {sub.feedback}
                      </p>
                    )}

                    {editing && (
                      <div className="space-y-3 pt-2">
                        <textarea
                          rows={3}
                          value={subContent}
                          onChange={(e) => setSubContent(e.target.value)}
                          placeholder="Write your response or reflection..."
                          className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 p-2.5 text-xs"
                        />
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <label className="inline-flex items-center gap-1.5 text-xs text-sky-700 dark:text-sky-400 cursor-pointer hover:underline">
                            <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>{subAttachment ? `Attached: ${subAttachment}` : 'Attach PDF / Image (optional)'}</span>
                            <input
                              type="file"
                              accept="image/*,application/pdf,text/plain"
                              onChange={(e) => handleAttachmentUpload(e, assign.id)}
                              className="sr-only"
                            />
                          </label>
                          <button
                            type="button"
                            onClick={() => handleAssignmentSubmit(assign)}
                            className="px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium"
                          >
                            Send Submission
                          </button>
                        </div>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section className="lg:col-span-5 space-y-6">
          {/* Achievements */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
            <div className="flex items-center gap-2">
              <Award className="w-4 h-4 text-sky-600 dark:text-sky-400" aria-hidden="true" />
              <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
                Milestones
              </h2>
            </div>
            <ul className="space-y-3">
              {achievements.map((badge) => (
                <li
                  key={badge.id}
                  className={`flex items-start justify-between gap-3 p-3 rounded-lg border ${
                    badge.earned
                      ? 'border-emerald-200 dark:border-emerald-900/50 bg-emerald-50/40 dark:bg-emerald-950/20'
                      : 'border-slate-200 dark:border-slate-800 opacity-75'
                  }`}
                >
                  <div>
                    <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                      {badge.title}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">{badge.description}</p>
                  </div>
                  <span className="text-xs font-mono shrink-0 text-slate-600 dark:text-slate-300 tabular-nums">
                    {badge.earned ? 'Earned' : badge.progressLabel}
                  </span>
                </li>
              ))}
            </ul>
          </div>

          {/* Saved Notes & Bookmarks */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-3">
            <div className="flex items-center gap-2">
              <Bookmark className="w-4 h-4 text-sky-600 dark:text-sky-400" aria-hidden="true" />
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                Bookmarked Lessons
              </h2>
            </div>
            {bookmarks.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Bookmark any lesson inside the Lesson Player to pin it here.
              </p>
            ) : (
              <ul className="space-y-2">
                {bookmarks.map((bk) => (
                  <li key={bk.id} className="flex items-center justify-between gap-2 text-xs">
                    <span className="truncate text-slate-700 dark:text-slate-300">{bk.lessonId}</span>
                    <button
                      type="button"
                      onClick={() => navigate('lesson', { courseId: bk.courseId, lessonId: bk.lessonId })}
                      className="text-sky-700 dark:text-sky-400 hover:underline shrink-0"
                    >
                      Open
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
