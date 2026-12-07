import { CheckCircle2, ShieldAlert, UserCheck, UserPlus } from 'lucide-react';
import { useEffect, useState } from 'react';
import { idSchema } from '../../schemas/validation';
import { useAuth } from '../../services/auth/authContext';
import { getDataProvider } from '../../services/data/dataProvider';
import { useAppStore } from '../../stores/appStore';
import type { AssessmentAttempt, Course, Enrollment, GuardianLink } from '../../types/domain';

interface LinkedStudentReport {
  link: GuardianLink;
  enrollments: Enrollment[];
  attempts: AssessmentAttempt[];
}

export function ParentDashboardView() {
  const { profile } = useAuth();
  const dataMode = useAppStore((s) => s.dataMode);
  const navigate = useAppStore((s) => s.navigate);
  const pushToast = useAppStore((s) => s.pushToast);

  const [reports, setReports] = useState<LinkedStudentReport[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [studentIdInput, setStudentIdInput] = useState('');
  const [studentNameInput, setStudentNameInput] = useState('');
  const [loading, setLoading] = useState(true);

  const authorized = profile && (profile.role === 'parent' || profile.role === 'admin');

  const loadLinks = async () => {
    if (!profile || !authorized) {
      setLoading(false);
      return;
    }
    setLoading(true);
    const provider = getDataProvider(dataMode);
    try {
      const [links, allCourses] = await Promise.all([
        provider.listGuardianLinks(profile.uid, 'parent'),
        provider.listCourses(),
      ]);
      setCourses(allCourses);
      const loadedReports: LinkedStudentReport[] = await Promise.all(
        links.map(async (link) => {
          if (link.status !== 'approved') {
            return { link, enrollments: [], attempts: [] };
          }
          const [enrs, atts] = await Promise.all([
            provider.listEnrollments(link.studentId).catch(() => []),
            provider.listAttempts(link.studentId).catch(() => []),
          ]);
          return { link, enrollments: enrs, attempts: atts };
        }),
      );
      setReports(loadedReports);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadLinks();
  }, [profile?.uid, profile?.role, dataMode]);

  if (!authorized) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-14 text-center space-y-4">
        <UserCheck className="w-10 h-10 text-sky-600 mx-auto" aria-hidden="true" />
        <h1 className="font-display text-3xl font-bold text-slate-900 dark:text-slate-100">
          Parent & Guardian Portal
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
          Sign in with a Guardian account or enter the Sample Guardian Sandbox to view authorized student progress and assessment summaries.
        </p>
        <button
          type="button"
          onClick={() => navigate('account')}
          className="px-5 py-2.5 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-sm font-medium"
        >
          Sign In or Try Sample Guardian
        </button>
      </div>
    );
  }

  const handleRequestLink = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsedId = idSchema.safeParse(studentIdInput.trim());
    if (!parsedId.success || !studentNameInput.trim()) {
      pushToast('error', 'Enter a valid Student ID and Student Name.');
      return;
    }
    try {
      await getDataProvider(dataMode).requestGuardianLink(
        profile.uid,
        parsedId.data,
        studentNameInput.trim().slice(0, 120),
      );
      setStudentIdInput('');
      setStudentNameInput('');
      pushToast('success', 'Guardian link request sent. The student must approve access from their Account panel.');
      await loadLinks();
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'Unable to send link request.');
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-8">
      <div>
        <h1 className="font-display text-3xl font-bold text-slate-900 dark:text-slate-100">
          Parent & Guardian Progress Portal
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
          Displays only explicitly approved student learning summaries and assessment scores. Private student study notes remain protected.
        </p>
      </div>

      {/* Request Student Link */}
      <form
        onSubmit={handleRequestLink}
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4"
      >
        <div className="flex items-center gap-2">
          <UserPlus className="w-4 h-4 text-sky-600 dark:text-sky-400" aria-hidden="true" />
          <h2 className="font-display text-base font-semibold">Link a Student Account</h2>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
          <label className="block text-xs font-medium">
            Student ID (from Student Account panel)
            <input
              type="text"
              value={studentIdInput}
              onChange={(e) => setStudentIdInput(e.target.value)}
              placeholder="e.g., local-student or UID"
              className="mt-1 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono"
            />
          </label>
          <label className="block text-xs font-medium">
            Student Display Name
            <input
              type="text"
              value={studentNameInput}
              onChange={(e) => setStudentNameInput(e.target.value)}
              placeholder="Student name"
              className="mt-1 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
            />
          </label>
          <button
            type="submit"
            className="py-2.5 px-4 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-sm font-medium"
          >
            Send Link Request
          </button>
        </div>
      </form>

      {loading ? (
        <div className="h-48 rounded-xl bg-slate-200/60 dark:bg-slate-800/60 animate-pulse" />
      ) : reports.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-8 text-center text-sm text-slate-500">
          No linked students yet. Submit a link request above using your student&apos;s account identifier.
        </div>
      ) : (
        <div className="space-y-6">
          {reports.map(({ link, enrollments, attempts }) => (
            <section
              key={link.id}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-4">
                <div>
                  <h2 className="font-display text-xl font-semibold text-slate-900 dark:text-slate-100">
                    {link.studentName}
                  </h2>
                  <p className="text-xs text-slate-500 font-mono">Student ID: {link.studentId}</p>
                </div>
                <div className="inline-flex items-center gap-1.5 text-xs font-medium">
                  {link.status === 'approved' ? (
                    <>
                      <CheckCircle2 className="w-4 h-4 text-emerald-600" aria-hidden="true" />
                      <span className="text-emerald-700 dark:text-emerald-400">Authorized</span>
                    </>
                  ) : (
                    <>
                      <ShieldAlert className="w-4 h-4 text-amber-600" aria-hidden="true" />
                      <span className="text-amber-700 dark:text-amber-400 capitalize">
                        Status: {link.status} (Awaiting student approval)
                      </span>
                    </>
                  )}
                </div>
              </div>

              {link.status === 'approved' && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-3">
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      Course Progress ({enrollments.length})
                    </h3>
                    {enrollments.length === 0 ? (
                      <p className="text-xs text-slate-500">No active enrollments yet.</p>
                    ) : (
                      <ul className="space-y-3">
                        {enrollments.map((enr) => {
                          const course = courses.find((c) => c.id === enr.courseId);
                          return (
                            <li key={enr.id} className="space-y-1 text-xs">
                              <div className="flex justify-between font-medium">
                                <span>{course?.title ?? enr.courseId}</span>
                                <span className="tabular-nums">{enr.progressPercent}%</span>
                              </div>
                              <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                                <div
                                  className="h-full bg-sky-600"
                                  style={{ width: `${enr.progressPercent}%` }}
                                />
                              </div>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </div>

                  <div className="space-y-3">
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      Recent Assessment Reports ({attempts.length})
                    </h3>
                    {attempts.length === 0 ? (
                      <p className="text-xs text-slate-500">No assessment attempts recorded.</p>
                    ) : (
                      <ul className="divide-y divide-slate-200 dark:divide-slate-800 text-xs tabular-nums">
                        {attempts.slice(0, 5).map((att) => (
                          <li key={att.id} className="py-2 flex justify-between">
                            <span>{att.assessmentId}</span>
                            <span className="font-mono font-semibold">{att.scorePercent}%</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>
              )}
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
