import { BookOpen, CheckCircle2, Clock, Search } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { MediaFrame } from '../../components/ui/MediaFrame';
import { useAuth } from '../../services/auth/authContext';
import { getDataProvider } from '../../services/data/dataProvider';
import { useAppStore } from '../../stores/appStore';
import type { Course, EducationLevel, Enrollment, Subject } from '../../types/domain';

export function CatalogView() {
  const { profile } = useAuth();
  const dataMode = useAppStore((s) => s.dataMode);
  const navigate = useAppStore((s) => s.navigate);
  const pushToast = useAppStore((s) => s.pushToast);

  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [enrollments, setEnrollments] = useState<Enrollment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSubject, setSelectedSubject] = useState<string>('all');
  const [selectedLevel, setSelectedLevel] = useState<EducationLevel | 'all'>('all');
  const [page, setPage] = useState(1);
  const pageSize = 6;

  useEffect(() => {
    let cancelled = false;
    const provider = getDataProvider(dataMode);
    setLoading(true);
    Promise.all([
      provider.listSubjects(),
      provider.listCourses(),
      profile ? provider.listEnrollments(profile.uid) : Promise.resolve([]),
    ])
      .then(([subjs, crses, enrs]) => {
        if (cancelled) return;
        setSubjects(subjs);
        setCourses(crses);
        setEnrollments(enrs);
        setLoading(false);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Unable to load catalog.');
          setLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [dataMode, profile]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return courses.filter((c) => {
      if (selectedSubject !== 'all' && c.subjectId !== selectedSubject) return false;
      if (selectedLevel !== 'all' && c.educationLevel !== selectedLevel) return false;
      if (q && !c.title.toLowerCase().includes(q) && !c.description.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [courses, searchQuery, selectedSubject, selectedLevel]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const paginated = filtered.slice((page - 1) * pageSize, page * pageSize);

  const handleEnrollAndOpen = async (course: Course) => {
    if (!profile) {
      navigate('lesson', { courseId: course.id });
      return;
    }
    try {
      const provider = getDataProvider(dataMode);
      const lessons = await provider.listLessons(course.id);
      const enrollment = await provider.enrollInCourse(profile.uid, course.id, lessons[0]?.id);
      setEnrollments((prev) => {
        const exists = prev.some((e) => e.courseId === course.id);
        return exists ? prev : [enrollment, ...prev];
      });
      pushToast('success', `Enrolled in ${course.title}`);
      navigate('lesson', { courseId: course.id, lessonId: enrollment.lastLessonId || lessons[0]?.id });
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'Enrollment failed.');
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold text-slate-900 dark:text-slate-100">
            Subjects & Course Catalog
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Browse structured curricula across primary, secondary, and advanced learning tracks.
          </p>
        </div>

        <div className="relative w-full md:w-80">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setPage(1);
            }}
            placeholder="Search courses or topics..."
            aria-label="Search courses"
            className="w-full pl-9 pr-4 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
          />
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
          <button
            type="button"
            onClick={() => {
              setSelectedSubject('all');
              setPage(1);
            }}
            className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap transition-colors ${
              selectedSubject === 'all'
                ? 'bg-slate-900 dark:bg-sky-500 text-white dark:text-slate-950'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800'
            }`}
          >
            All Subjects
          </button>
          {subjects.map((subj) => (
            <button
              key={subj.id}
              type="button"
              onClick={() => {
                setSelectedSubject(subj.id);
                setPage(1);
              }}
              className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap transition-colors ${
                selectedSubject === subj.id
                  ? 'bg-slate-900 dark:bg-sky-500 text-white dark:text-slate-950'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800'
              }`}
            >
              {subj.name}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-200/70 dark:bg-slate-800/80 rounded-lg self-start">
          {(['all', 'primary', 'secondary', 'advanced'] as const).map((lvl) => (
            <button
              key={lvl}
              type="button"
              onClick={() => {
                setSelectedLevel(lvl);
                setPage(1);
              }}
              className={`px-2.5 py-1 text-xs font-medium rounded-md capitalize whitespace-nowrap transition-colors ${
                selectedLevel === lvl
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              {lvl}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-xl border border-rose-200 dark:border-rose-900/50 bg-rose-50 dark:bg-rose-950/30 text-sm text-rose-700 dark:text-rose-300">
          {error}
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3].map((n) => (
            <div key={n} className="h-80 rounded-xl bg-slate-200/60 dark:bg-slate-800/60 animate-pulse" />
          ))}
        </div>
      ) : paginated.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-10 text-center space-y-3">
          <BookOpen className="w-8 h-8 text-slate-400 mx-auto" aria-hidden="true" />
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
            No matching courses found
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Try clearing your search query or switching to All Subjects.
          </p>
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              setSelectedSubject('all');
              setSelectedLevel('all');
            }}
            className="px-4 py-2 text-sm font-medium rounded-lg bg-sky-600 text-white hover:bg-sky-700"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {paginated.map((course) => {
              const subject = subjects.find((s) => s.id === course.subjectId);
              const enrollment = enrollments.find((e) => e.courseId === course.id);
              return (
                <article
                  key={course.id}
                  className="flex flex-col bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden"
                >
                  <div className="h-44 w-full bg-slate-100 dark:bg-slate-800">
                    <MediaFrame
                      src={course.thumbnailUrl}
                      alt={`${course.title} cover`}
                      title={course.title}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                        <span>{subject?.name ?? 'Subject'}</span>
                        <span aria-hidden="true">·</span>
                        <span>{course.gradeBand ?? course.educationLevel}</span>
                        {course.isSampleCatalog && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>Sample Catalog</span>
                          </>
                        )}
                      </div>
                      <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
                        {course.title}
                      </h2>
                      <p className="text-sm text-slate-600 dark:text-slate-300 line-clamp-3">
                        {course.description}
                      </p>
                    </div>

                    <div className="space-y-3 pt-3 border-t border-slate-100 dark:border-slate-800">
                      <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                        <span className="inline-flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                          {course.estimatedMinutes ?? 45} min
                        </span>
                        {enrollment ? (
                          <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-medium">
                            <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                            Enrolled · {enrollment.progressPercent}%
                          </span>
                        ) : (
                          <span>{course.lessonCount ?? 1} lessons</span>
                        )}
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleEnrollAndOpen(course)}
                          className="flex-1 px-4 py-2 text-sm font-medium rounded-lg bg-sky-600 hover:bg-sky-700 text-white transition-colors"
                        >
                          {enrollment ? 'Continue Learning' : profile ? 'Enroll & Start' : 'Preview Lesson'}
                        </button>
                        <button
                          type="button"
                          onClick={() => navigate('assessment', { courseId: course.id })}
                          className="px-3 py-2 text-sm font-medium rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                        >
                          Quiz
                        </button>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>

          {totalPages > 1 && (
            <div className="flex items-center justify-center gap-3 pt-4">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
                className="px-3 py-1.5 text-sm rounded-lg border border-slate-300 dark:border-slate-700 disabled:opacity-40"
              >
                Previous
              </button>
              <span className="text-sm text-slate-600 dark:text-slate-400 tabular-nums">
                Page {page} of {totalPages}
              </span>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="px-3 py-1.5 text-sm rounded-lg border border-slate-300 dark:border-slate-700 disabled:opacity-40"
              >
                Next
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
