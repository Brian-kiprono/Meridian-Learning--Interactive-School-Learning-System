import { ArrowRight, Compass, Cpu, FlaskConical, GraduationCap } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useAuth } from '../../services/auth/authContext';
import { getDataProvider } from '../../services/data/dataProvider';
import { useAppStore } from '../../stores/appStore';
import type { Announcement, Course, Subject } from '../../types/domain';
import { MediaFrame } from '../../components/ui/MediaFrame';

export function HomeLandingView() {
  const { profile } = useAuth();
  const dataMode = useAppStore((s) => s.dataMode);
  const navigate = useAppStore((s) => s.navigate);

  const [courses, setCourses] = useState<Course[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    const provider = getDataProvider(dataMode);
    Promise.all([
      provider.listCourses(),
      provider.listSubjects(),
      provider.listAnnouncements().catch(() => []),
    ])
      .then(([loadedCourses, loadedSubjects, loadedAnn]) => {
        if (cancelled) return;
        setCourses(loadedCourses);
        setSubjects(loadedSubjects);
        setAnnouncements(loadedAnn);
        setLoading(false);
      })
      .catch(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [dataMode]);

  const subjectName = (subjectId: string) =>
    subjects.find((s) => s.id === subjectId)?.name ?? 'General Studies';

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-14">
      {/* Hero Split */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        <div className="lg:col-span-7 flex flex-col justify-center space-y-6 py-2">
          <div className="flex items-center gap-2 text-xs font-medium text-sky-700 dark:text-sky-400">
            <span>Meridian Digital School</span>
            <span aria-hidden="true">·</span>
            <span>Interactive STEM & Humanities</span>
          </div>

          <h1 className="font-display text-4xl sm:text-5xl font-bold tracking-tight text-slate-900 dark:text-slate-100 text-balance leading-[1.1]">
            Understand complex concepts by manipulating them directly.
          </h1>

          <p className="text-base sm:text-lg text-slate-600 dark:text-slate-300 max-w-2xl leading-relaxed">
            Meridian combines structured lessons, live mathematical and scientific simulations, a sandboxed programming laboratory, and authentic progress tracking across student, teacher, guardian, and school administrator workspaces.
          </p>

          <div className="flex flex-wrap items-center gap-4 pt-2">
            <button
              type="button"
              onClick={() => navigate('catalog')}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-lg bg-sky-600 hover:bg-sky-700 text-white font-medium text-sm transition-colors whitespace-nowrap"
            >
              <span>Explore Course Catalog</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => navigate('studio')}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 font-medium text-sm transition-colors whitespace-nowrap"
            >
              <span>Open Visual Learning Studio</span>
            </button>

            {!profile && (
              <button
                type="button"
                onClick={() => navigate('account')}
                className="text-sm font-medium text-slate-700 dark:text-slate-300 hover:text-sky-600 dark:hover:text-sky-400 underline underline-offset-4 whitespace-nowrap"
              >
                Sign in or try Local Sandbox
              </button>
            )}
          </div>
        </div>

        <div className="lg:col-span-5">
          <div className="h-full min-h-[280px] rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900">
            <MediaFrame
              src="/src/assets/images/hero_learning_studio_1796661342446.jpg"
              alt="Students studying geometric models and analytical notebooks in a sunlit architectural studio"
              title="Meridian Interactive Learning Studio"
              className="w-full h-full lg:h-full object-cover"
            />
          </div>
        </div>
      </section>

      {/* 4-column Architectural Pillars */}
      <section aria-label="Core capabilities" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 border-y border-slate-200 dark:border-slate-800 py-8">
        <button
          type="button"
          onClick={() => navigate('catalog')}
          className="text-left space-y-2 group"
        >
          <GraduationCap className="w-5 h-5 text-sky-600 dark:text-sky-400" aria-hidden="true" />
          <h2 className="font-semibold text-base text-slate-900 dark:text-slate-100 group-hover:text-sky-600 dark:group-hover:text-sky-400 transition-colors">
            Structured Lesson Player
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
            Sectioned explanations, KaTeX notation, transcripts, knowledge checks, and persistent study notes.
          </p>
        </button>

        <button
          type="button"
          onClick={() => navigate('studio')}
          className="text-left space-y-2 group"
        >
          <FlaskConical className="w-5 h-5 text-sky-600 dark:text-sky-400" aria-hidden="true" />
          <h2 className="font-semibold text-base text-slate-900 dark:text-slate-100 group-hover:text-sky-600 dark:group-hover:text-sky-400 transition-colors">
            Visual Learning Studio
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
            Manipulate parabolic graphs, fractions, projectile trajectories, Bohr shells, and cell organelles.
          </p>
        </button>

        <button
          type="button"
          onClick={() => navigate('programming')}
          className="text-left space-y-2 group"
        >
          <Cpu className="w-5 h-5 text-sky-600 dark:text-sky-400" aria-hidden="true" />
          <h2 className="font-semibold text-base text-slate-900 dark:text-slate-100 group-hover:text-sky-600 dark:group-hover:text-sky-400 transition-colors">
            Isolated Code Laboratory
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
            Write code in CodeMirror and test JavaScript inside a strict browser Web Worker sandbox.
          </p>
        </button>

        <button
          type="button"
          onClick={() => navigate(profile?.role === 'teacher' ? 'teacher' : profile?.role === 'admin' ? 'admin' : 'dashboard')}
          className="text-left space-y-2 group"
        >
          <Compass className="w-5 h-5 text-sky-600 dark:text-sky-400" aria-hidden="true" />
          <h2 className="font-semibold text-base text-slate-900 dark:text-slate-100 group-hover:text-sky-600 dark:group-hover:text-sky-400 transition-colors">
            Role-Scoped Workspaces
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
            Dedicated tools for learners, teachers, verified parents, and platform administrators.
          </p>
        </button>
      </section>

      {/* Featured Courses */}
      <section className="space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-100">
              Featured Curriculum Courses
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
              Explore interactive courses across primary, secondary, and advanced tracks.
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate('catalog')}
            className="text-sm font-medium text-sky-700 dark:text-sky-400 hover:underline whitespace-nowrap"
          >
            View all courses
          </button>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="h-72 rounded-xl bg-slate-200/60 dark:bg-slate-800/60 animate-pulse"
              />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {courses.slice(0, 6).map((course) => (
              <article
                key={course.id}
                className="flex flex-col bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden hover:border-slate-300 dark:hover:border-slate-700 transition-colors"
              >
                <div className="h-44 w-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <MediaFrame
                    src={course.thumbnailUrl}
                    alt={`${course.title} illustration`}
                    title={course.title}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                      <span>{subjectName(course.subjectId)}</span>
                      <span aria-hidden="true">·</span>
                      <span className="capitalize">{course.educationLevel}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{course.estimatedMinutes ?? 45} min</span>
                    </div>
                    <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
                      {course.title}
                    </h3>
                    <p className="text-sm text-slate-600 dark:text-slate-300 line-clamp-2">
                      {course.description}
                    </p>
                  </div>

                  <div className="flex items-center justify-between pt-3 border-t border-slate-100 dark:border-slate-800">
                    <span className="text-xs text-slate-500 dark:text-slate-400 truncate max-w-[160px]">
                      {course.authorName}
                    </span>
                    <button
                      type="button"
                      onClick={() => navigate('lesson', { courseId: course.id })}
                      className="text-sm font-medium text-sky-700 dark:text-sky-400 hover:underline whitespace-nowrap"
                    >
                      Open Course
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Announcements if present */}
      {announcements.length > 0 && (
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-3">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            School Announcements · {announcements[0].authorName}
          </div>
          <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
            {announcements[0].title}
          </h3>
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            {announcements[0].body}
          </p>
        </section>
      )}
    </div>
  );
}
