import { BookPlus, CheckSquare, FilePlus2, GraduationCap, Send, Users } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import {
  assignmentInputSchema,
  classroomInputSchema,
  courseInputSchema,
  gradeSubmissionSchema,
  lessonInputSchema,
  sanitizeId,
} from '../../schemas/validation';
import { useAuth } from '../../services/auth/authContext';
import { getDataProvider } from '../../services/data/dataProvider';
import { useAppStore } from '../../stores/appStore';
import type { Assignment, Classroom, Course, EducationLevel, Subject, Submission } from '../../types/domain';

export function TeacherWorkspaceView() {
  const { profile, isLocalSandbox } = useAuth();
  const dataMode = useAppStore((s) => s.dataMode);
  const navigate = useAppStore((s) => s.navigate);
  const pushToast = useAppStore((s) => s.pushToast);

  const [tab, setTab] = useState<'courses' | 'classes' | 'grading' | 'analytics'>('courses');
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [classes, setClasses] = useState<Classroom[]>([]);
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [selectedAssignId, setSelectedAssignId] = useState<string>('');
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [loading, setLoading] = useState(true);

  // Course creation state
  const [courseTitle, setCourseTitle] = useState('');
  const [courseDesc, setCourseDesc] = useState('');
  const [courseSubjectId, setCourseSubjectId] = useState('subj-math');
  const [courseLevel, setCourseLevel] = useState<EducationLevel>('secondary');
  const [courseStatus, setCourseStatus] = useState<'draft' | 'published'>('published');

  // Lesson creation state
  const [lessonCourseId, setLessonCourseId] = useState('');
  const [lessonUnit, setLessonUnit] = useState('Unit 1: Core Concepts');
  const [lessonTitle, setLessonTitle] = useState('');
  const [lessonSummary, setLessonSummary] = useState('');
  const [lessonBody, setLessonBody] = useState('');

  // Classroom & Assignment state
  const [className, setClassName] = useState('');
  const [classSubjectId, setClassSubjectId] = useState('subj-math');
  const [assignTitle, setAssignTitle] = useState('');
  const [assignClassId, setAssignClassId] = useState('');
  const [assignCourseId, setAssignCourseId] = useState('');
  const [assignInstructions, setAssignInstructions] = useState('');
  const [assignMaxPoints, setAssignMaxPoints] = useState(20);

  // Grading state
  const [gradeDrafts, setGradeDrafts] = useState<Record<string, { score: string; feedback: string }>>({});

  const authorized = profile && (profile.role === 'teacher' || profile.role === 'admin');

  const refreshData = async () => {
    if (!profile || !authorized) {
      setLoading(false);
      return;
    }
    const provider = getDataProvider(dataMode);
    setLoading(true);
    try {
      const [subjs, crses, cls, assigns] = await Promise.all([
        provider.listSubjects(),
        provider.listCourses({ includeUnpublished: true }),
        provider.listClassrooms(profile.role === 'admin' ? undefined : profile.uid),
        provider.listAssignments(profile.role === 'admin' ? undefined : profile.uid),
      ]);
      setSubjects(subjs);
      setCourses(crses);
      setClasses(cls);
      setAssignments(assigns);
      if (!lessonCourseId && crses[0]) setLessonCourseId(crses[0].id);
      if (!assignClassId && cls[0]) setAssignClassId(cls[0].id);
      if (!assignCourseId && crses[0]) setAssignCourseId(crses[0].id);
      if (assigns[0]) {
        const target = selectedAssignId || assigns[0].id;
        setSelectedAssignId(target);
        const subs = await provider.listSubmissions(target);
        setSubmissions(subs);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void refreshData();
  }, [profile?.uid, profile?.role, dataMode]);

  useEffect(() => {
    if (!selectedAssignId || !authorized) return;
    getDataProvider(dataMode).listSubmissions(selectedAssignId).then(setSubmissions).catch(() => null);
  }, [selectedAssignId, dataMode, authorized]);

  if (!authorized) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-14 text-center space-y-4">
        <GraduationCap className="w-10 h-10 text-sky-600 mx-auto" aria-hidden="true" />
        <h1 className="font-display text-3xl font-bold text-slate-900 dark:text-slate-100">
          Teacher Workspace
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
          Course creation, lesson authoring, classroom rosters, and submission grading require a Teacher or Administrator role.
        </p>
        <button
          type="button"
          onClick={() => navigate('account')}
          className="px-5 py-2.5 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-sm font-medium"
        >
          Manage Role or Enter Sample Teacher Sandbox
        </button>
      </div>
    );
  }

  const handleCreateCourse = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = courseInputSchema.safeParse({
      subjectId: courseSubjectId,
      title: courseTitle,
      description: courseDesc,
      educationLevel: courseLevel,
      gradeBand: courseLevel === 'primary' ? 'Grades 1-6' : courseLevel === 'secondary' ? 'Grades 7-12' : 'Advanced',
      estimatedMinutes: 45,
      status: courseStatus,
    });
    if (!parsed.success) {
      pushToast('error', parsed.error.issues[0]?.message ?? 'Invalid course details.');
      return;
    }
    const id = `${sanitizeId(parsed.data.title)}-${Date.now().toString(36)}`;
    try {
      await getDataProvider(dataMode).saveCourse(
        {
          id,
          ...parsed.data,
          authorId: profile.uid,
          authorName: profile.displayName,
          lessonCount: 0,
        },
        true,
      );
      setCourseTitle('');
      setCourseDesc('');
      pushToast('success', 'Course saved.');
      await refreshData();
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'Unable to save course.');
    }
  };

  const handleToggleCourseStatus = async (course: Course) => {
    const nextStatus = course.status === 'published' ? 'archived' : 'published';
    try {
      await getDataProvider(dataMode).saveCourse({ ...course, status: nextStatus }, false);
      pushToast('success', `Course status updated to ${nextStatus}.`);
      await refreshData();
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'Status update failed.');
    }
  };

  const handleCreateLesson = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = lessonInputSchema.safeParse({
      courseId: lessonCourseId,
      unitTitle: lessonUnit,
      title: lessonTitle,
      summary: lessonSummary,
      estimatedMinutes: 20,
      order: 10,
      status: 'published',
    });
    if (!parsed.success) {
      pushToast('error', parsed.error.issues[0]?.message ?? 'Invalid lesson fields.');
      return;
    }
    const id = `les-${Date.now().toString(36)}`;
    try {
      await getDataProvider(dataMode).saveLesson(
        {
          id,
          ...parsed.data,
          authorId: profile.uid,
          objectives: [parsed.data.summary || 'Master the core concept through guided practice.'],
          blocks: [
            {
              id: `blk-${Date.now()}`,
              type: 'prose',
              title: parsed.data.title,
              body: lessonBody || parsed.data.summary || 'Lesson introduction.',
            },
          ],
        },
        true,
      );
      setLessonTitle('');
      setLessonSummary('');
      setLessonBody('');
      pushToast('success', 'Lesson published to course.');
      await refreshData();
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'Unable to publish lesson.');
    }
  };

  const handleCreateClass = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = classroomInputSchema.safeParse({ name: className, subjectId: classSubjectId });
    if (!parsed.success) {
      pushToast('error', parsed.error.issues[0]?.message ?? 'Invalid classroom fields.');
      return;
    }
    const id = `cls-${Date.now().toString(36)}`;
    const joinCode = `MRD${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
    try {
      await getDataProvider(dataMode).createClassroom({
        id,
        name: parsed.data.name,
        subjectId: parsed.data.subjectId,
        teacherId: profile.uid,
        teacherName: profile.displayName,
        joinCode,
      });
      setClassName('');
      pushToast('success', `Classroom created with join code ${joinCode}.`);
      await refreshData();
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'Could not create classroom.');
    }
  };

  const handleCreateAssignment = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = assignmentInputSchema.safeParse({
      classId: assignClassId || 'class-general',
      courseId: assignCourseId || courses[0]?.id || 'course-functions-calculus',
      title: assignTitle,
      instructions: assignInstructions,
      dueAt: new Date(Date.now() + 7 * 86400000).toISOString(),
      maxPoints: Number(assignMaxPoints),
      status: 'published',
    });
    if (!parsed.success) {
      pushToast('error', parsed.error.issues[0]?.message ?? 'Invalid assignment fields.');
      return;
    }
    try {
      await getDataProvider(dataMode).saveAssignment(
        {
          id: `asg-${Date.now().toString(36)}`,
          ...parsed.data,
          teacherId: profile.uid,
        },
        true,
      );
      setAssignTitle('');
      setAssignInstructions('');
      pushToast('success', 'Assignment published.');
      await refreshData();
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'Could not publish assignment.');
    }
  };

  const handleGrade = async (submission: Submission) => {
    const draft = gradeDrafts[submission.id];
    const parsed = gradeSubmissionSchema.safeParse({
      score: Number(draft?.score ?? submission.score ?? 0),
      feedback: draft?.feedback ?? submission.feedback ?? '',
    });
    if (!parsed.success) {
      pushToast('error', parsed.error.issues[0]?.message ?? 'Provide a valid numeric score and feedback.');
      return;
    }
    try {
      const provider = getDataProvider(dataMode);
      await provider.gradeSubmission({
        assignmentId: submission.assignmentId,
        submissionId: submission.id,
        score: parsed.data.score,
        feedback: parsed.data.feedback,
      });
      await provider.createNotification({
        id: `notif-${Date.now()}`,
        userId: submission.studentId,
        title: 'Assignment Graded',
        message: `Your submission received ${parsed.data.score} pts. Feedback: ${parsed.data.feedback}`,
        category: 'feedback',
        read: false,
      });
      pushToast('success', 'Grade & feedback saved.');
      const updated = await provider.listSubmissions(submission.assignmentId);
      setSubmissions(updated);
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'Grading failed.');
    }
  };

  const handlePublishCatalogToCloud = async () => {
    const provider = getDataProvider(dataMode);
    if (!provider.publishSampleCurriculumToCloud) return;
    try {
      const count = await provider.publishSampleCurriculumToCloud(profile.uid, profile.displayName);
      pushToast('success', `Published ${count} curriculum records to Cloud Firestore.`);
      await refreshData();
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'Cloud curriculum publish failed.');
    }
  };

  const analyticsData = courses.slice(0, 6).map((c) => ({
    name: c.title.slice(0, 16),
    minutes: c.estimatedMinutes ?? 30,
    lessons: c.lessonCount ?? 1,
  }));

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold text-slate-900 dark:text-slate-100">
            Teacher Workspace
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Author courses and lessons, manage classrooms and assignments, and review student submissions.
          </p>
        </div>
        {!isLocalSandbox && dataMode === 'cloud' && (
          <button
            type="button"
            onClick={handlePublishCatalogToCloud}
            className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            Publish Sample Curriculum to Cloud
          </button>
        )}
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-2 border-b border-slate-200 dark:border-slate-800">
        {(
          [
            { id: 'courses', label: 'Courses & Lessons', icon: BookPlus },
            { id: 'classes', label: 'Classes & Assignments', icon: Users },
            { id: 'grading', label: 'Submissions & Grading', icon: CheckSquare },
            { id: 'analytics', label: 'Teaching Analytics', icon: FilePlus2 },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs sm:text-sm font-medium whitespace-nowrap ${
                tab === item.id
                  ? 'bg-slate-900 dark:bg-sky-500 text-white dark:text-slate-950'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <Icon className="w-4 h-4" aria-hidden="true" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {loading ? (
        <div className="h-64 rounded-xl bg-slate-200/60 dark:bg-slate-800/60 animate-pulse" />
      ) : tab === 'courses' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Course Creator */}
          <form
            onSubmit={handleCreateCourse}
            className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4"
          >
            <h2 className="font-display text-lg font-semibold">Create New Course</h2>
            <label className="block text-xs font-medium">
              Subject
              <select
                value={courseSubjectId}
                onChange={(e) => setCourseSubjectId(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
              >
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-xs font-medium">
              Course Title
              <input
                type="text"
                required
                value={courseTitle}
                onChange={(e) => setCourseTitle(e.target.value)}
                placeholder="e.g., Linear Systems & Matrix Transformations"
                className="mt-1 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
              />
            </label>
            <label className="block text-xs font-medium">
              Description
              <textarea
                rows={3}
                required
                value={courseDesc}
                onChange={(e) => setCourseDesc(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
              />
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="block text-xs font-medium">
                Level
                <select
                  value={courseLevel}
                  onChange={(e) => setCourseLevel(e.target.value as EducationLevel)}
                  className="mt-1 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
                >
                  <option value="primary">Primary</option>
                  <option value="secondary">Secondary</option>
                  <option value="advanced">Advanced</option>
                </select>
              </label>
              <label className="block text-xs font-medium">
                Visibility
                <select
                  value={courseStatus}
                  onChange={(e) => setCourseStatus(e.target.value as 'draft' | 'published')}
                  className="mt-1 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
                >
                  <option value="published">Published</option>
                  <option value="draft">Draft</option>
                </select>
              </label>
            </div>
            <button
              type="submit"
              className="w-full py-2.5 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-sm font-medium"
            >
              Create Course
            </button>
          </form>

          {/* Lesson Editor & Course List */}
          <div className="lg:col-span-7 space-y-6">
            <form
              onSubmit={handleCreateLesson}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4"
            >
              <h2 className="font-display text-lg font-semibold">Add Lesson to Course</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block text-xs font-medium">
                  Target Course
                  <select
                    value={lessonCourseId}
                    onChange={(e) => setLessonCourseId(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
                  >
                    {courses.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.title}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block text-xs font-medium">
                  Unit Title
                  <input
                    type="text"
                    required
                    value={lessonUnit}
                    onChange={(e) => setLessonUnit(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
                  />
                </label>
              </div>
              <label className="block text-xs font-medium">
                Lesson Title
                <input
                  type="text"
                  required
                  value={lessonTitle}
                  onChange={(e) => setLessonTitle(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
                />
              </label>
              <label className="block text-xs font-medium">
                Lesson Explanation Content
                <textarea
                  rows={3}
                  value={lessonBody}
                  onChange={(e) => setLessonBody(e.target.value)}
                  placeholder="Write clear, sectioned explanation content..."
                  className="mt-1 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
                />
              </label>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-slate-900 dark:bg-sky-500 text-white dark:text-slate-950 text-xs font-medium"
              >
                Publish Lesson
              </button>
            </form>

            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-3">
              <h2 className="font-display text-base font-semibold">Managed Courses ({courses.length})</h2>
              <ul className="divide-y divide-slate-200 dark:divide-slate-800">
                {courses.map((c) => (
                  <li key={c.id} className="py-3 flex flex-wrap items-center justify-between gap-2 text-sm">
                    <div>
                      <p className="font-medium text-slate-900 dark:text-slate-100">{c.title}</p>
                      <p className="text-xs text-slate-500 capitalize">
                        Status: {c.status} · {c.educationLevel}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => navigate('lesson', { courseId: c.id })}
                        className="text-xs font-medium text-sky-700 dark:text-sky-400 hover:underline"
                      >
                        Preview
                      </button>
                      {(c.authorId === profile.uid || profile.role === 'admin' || isLocalSandbox) && (
                        <button
                          type="button"
                          onClick={() => handleToggleCourseStatus(c)}
                          className="px-2.5 py-1 rounded border border-slate-300 dark:border-slate-700 text-xs"
                        >
                          {c.status === 'published' ? 'Archive' : 'Publish'}
                        </button>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      ) : tab === 'classes' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 space-y-6">
            <form
              onSubmit={handleCreateClass}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4"
            >
              <h2 className="font-display text-lg font-semibold">Create Classroom</h2>
              <label className="block text-xs font-medium">
                Class Name
                <input
                  type="text"
                  required
                  value={className}
                  onChange={(e) => setClassName(e.target.value)}
                  placeholder="e.g., Grade 11 Physics — Period 3"
                  className="mt-1 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
                />
              </label>
              <label className="block text-xs font-medium">
                Subject
                <select
                  value={classSubjectId}
                  onChange={(e) => setClassSubjectId(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
                >
                  {subjects.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </label>
              <button
                type="submit"
                className="w-full py-2 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-sm font-medium"
              >
                Create Classroom
              </button>
            </form>

            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-3">
              <h3 className="font-display text-base font-semibold">Your Classrooms ({classes.length})</h3>
              {classes.length === 0 ? (
                <p className="text-xs text-slate-500">No classrooms created yet.</p>
              ) : (
                <ul className="divide-y divide-slate-200 dark:divide-slate-800">
                  {classes.map((cls) => (
                    <li key={cls.id} className="py-2.5 flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-900 dark:text-slate-100">{cls.name}</span>
                      <code className="font-mono px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800">
                        Code: {cls.joinCode}
                      </code>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          <form
            onSubmit={handleCreateAssignment}
            className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4"
          >
            <h2 className="font-display text-lg font-semibold">Publish Assignment</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block text-xs font-medium">
                Classroom
                <select
                  value={assignClassId}
                  onChange={(e) => setAssignClassId(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
                >
                  {classes.length === 0 && <option value="class-general">General Class</option>}
                  {classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block text-xs font-medium">
                Linked Course
                <select
                  value={assignCourseId}
                  onChange={(e) => setAssignCourseId(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
                >
                  {courses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.title}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <label className="sm:col-span-2 block text-xs font-medium">
                Assignment Title
                <input
                  type="text"
                  required
                  value={assignTitle}
                  onChange={(e) => setAssignTitle(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
                />
              </label>
              <label className="block text-xs font-medium">
                Max Points
                <input
                  type="number"
                  min={1}
                  max={1000}
                  value={assignMaxPoints}
                  onChange={(e) => setAssignMaxPoints(Number(e.target.value))}
                  className="mt-1 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm tabular-nums"
                />
              </label>
            </div>

            <label className="block text-xs font-medium">
              Instructions
              <textarea
                rows={4}
                value={assignInstructions}
                onChange={(e) => setAssignInstructions(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
              />
            </label>

            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-sm font-medium"
            >
              <Send className="w-4 h-4" aria-hidden="true" />
              Publish Assignment
            </button>
          </form>
        </div>
      ) : tab === 'grading' ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <h2 className="font-display text-lg font-semibold">Review & Grade Submissions</h2>
            <select
              value={selectedAssignId}
              onChange={(e) => setSelectedAssignId(e.target.value)}
              aria-label="Select assignment to grade"
              className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
            >
              {assignments.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.title}
                </option>
              ))}
            </select>
          </div>

          {submissions.length === 0 ? (
            <p className="text-sm text-slate-500 py-6 text-center">
              No student submissions recorded for this assignment yet.
            </p>
          ) : (
            <ul className="divide-y divide-slate-200 dark:divide-slate-800">
              {submissions.map((sub) => {
                const draft = gradeDrafts[sub.id] ?? {
                  score: sub.score !== undefined ? String(sub.score) : '',
                  feedback: sub.feedback ?? '',
                };
                return (
                  <li key={sub.id} className="py-5 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="font-semibold text-sm text-slate-900 dark:text-slate-100">
                          {sub.studentName}
                        </span>
                        <span className="text-xs text-slate-500 ml-2">
                          Submitted {new Date(sub.submittedAt).toLocaleString()}
                        </span>
                      </div>
                      <span className="text-xs font-medium capitalize text-sky-700 dark:text-sky-400">
                        Status: {sub.status}
                      </span>
                    </div>

                    <p className="text-sm text-slate-700 dark:text-slate-300 p-3.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                      {sub.content}
                    </p>

                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
                      <label className="sm:col-span-2 block text-xs font-medium">
                        Score
                        <input
                          type="number"
                          min={0}
                          max={1000}
                          value={draft.score}
                          onChange={(e) =>
                            setGradeDrafts((prev) => ({
                              ...prev,
                              [sub.id]: { ...draft, score: e.target.value },
                            }))
                          }
                          className="mt-1 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-sm tabular-nums"
                        />
                      </label>
                      <label className="sm:col-span-8 block text-xs font-medium">
                        Constructive Feedback
                        <input
                          type="text"
                          value={draft.feedback}
                          onChange={(e) =>
                            setGradeDrafts((prev) => ({
                              ...prev,
                              [sub.id]: { ...draft, feedback: e.target.value },
                            }))
                          }
                          placeholder="Explain strengths and specific next steps..."
                          className="mt-1 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-sm"
                        />
                      </label>
                      <button
                        type="button"
                        onClick={() => handleGrade(sub)}
                        className="sm:col-span-2 py-2 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium"
                      >
                        Save Grade
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      ) : (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
          <h2 className="font-display text-lg font-semibold">Course Depth & Instructional Time</h2>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={analyticsData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" strokeOpacity={0.2} />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip />
                <Bar dataKey="minutes" name="Estimated Minutes" fill="#0f766e" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}
    </div>
  );
}
