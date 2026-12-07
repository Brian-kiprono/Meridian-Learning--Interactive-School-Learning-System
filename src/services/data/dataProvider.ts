import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  db,
  handleFirestoreError,
  isFirebaseConfigured,
  OperationType,
} from '../firebase/config';
import {
  SAMPLE_ASSESSMENTS,
  SAMPLE_COURSES,
  SAMPLE_LESSONS,
  SAMPLE_SUBJECTS,
} from './curriculumCatalog';
import { sanitizeId } from '../../schemas/validation';
import type {
  AccountStatus,
  Announcement,
  Assessment,
  AssessmentAttempt,
  Assignment,
  AuditEvent,
  Classroom,
  Course,
  Enrollment,
  GuardianLink,
  Lesson,
  LessonNote,
  NotificationItem,
  Subject,
  Submission,
  UserPrivateInfo,
  UserProfile,
  UserRole,
} from '../../types/domain';

function toIso(val: unknown): string {
  if (!val) return new Date().toISOString();
  if (typeof val === 'string') return val;
  if (val instanceof Timestamp) return val.toDate().toISOString();
  if (typeof val === 'object' && 'toDate' in val && typeof (val as { toDate: () => Date }).toDate === 'function') {
    return (val as { toDate: () => Date }).toDate().toISOString();
  }
  return new Date().toISOString();
}

export interface LearningDataProvider {
  mode: 'cloud' | 'local-dev';
  listSubjects: (includeArchived?: boolean) => Promise<Subject[]>;
  saveSubject: (subject: Omit<Subject, 'createdAt'>, actorId: string) => Promise<void>;
  listCourses: (options?: { includeUnpublished?: boolean; authorId?: string }) => Promise<Course[]>;
  saveCourse: (course: Omit<Course, 'createdAt' | 'updatedAt' | 'isSampleCatalog'>, isNew: boolean) => Promise<void>;
  deleteCourse: (courseId: string) => Promise<void>;
  listLessons: (courseId: string, includeUnpublished?: boolean) => Promise<Lesson[]>;
  saveLesson: (lesson: Omit<Lesson, 'createdAt' | 'updatedAt'>, isNew: boolean) => Promise<void>;
  listAssessments: (courseId?: string) => Promise<Assessment[]>;
  listEnrollments: (userId: string) => Promise<Enrollment[]>;
  enrollInCourse: (userId: string, courseId: string, firstLessonId?: string) => Promise<Enrollment>;
  updateLessonProgress: (params: {
    userId: string;
    courseId: string;
    lessonId: string;
    sectionIndex: number;
    markCompleted: boolean;
    totalLessons: number;
  }) => Promise<Enrollment>;
  getLessonNote: (userId: string, lessonId: string) => Promise<LessonNote | null>;
  listBookmarkedNotes: (userId: string) => Promise<LessonNote[]>;
  saveLessonNote: (note: Omit<LessonNote, 'updatedAt'>) => Promise<LessonNote>;
  listAttempts: (userId: string) => Promise<AssessmentAttempt[]>;
  submitAttempt: (attempt: Omit<AssessmentAttempt, 'submittedAt'>) => Promise<AssessmentAttempt>;
  listClassrooms: (teacherId?: string) => Promise<Classroom[]>;
  createClassroom: (classroom: Omit<Classroom, 'createdAt'>) => Promise<Classroom>;
  listAssignments: (teacherId?: string) => Promise<Assignment[]>;
  saveAssignment: (assignment: Omit<Assignment, 'createdAt'>, isNew: boolean) => Promise<void>;
  listSubmissions: (assignmentId: string, studentOnlyId?: string) => Promise<Submission[]>;
  submitAssignment: (submission: Omit<Submission, 'submittedAt' | 'status'>) => Promise<Submission>;
  gradeSubmission: (params: {
    assignmentId: string;
    submissionId: string;
    score: number;
    feedback: string;
  }) => Promise<void>;
  listGuardianLinks: (userId: string, role: UserRole) => Promise<GuardianLink[]>;
  requestGuardianLink: (guardianId: string, studentId: string, studentName: string) => Promise<GuardianLink>;
  updateGuardianLinkStatus: (linkId: string, status: 'approved' | 'revoked') => Promise<void>;
  listNotifications: (userId: string) => Promise<NotificationItem[]>;
  markNotificationRead: (userId: string, notificationId: string) => Promise<void>;
  createNotification: (item: Omit<NotificationItem, 'createdAt'>) => Promise<void>;
  listAnnouncements: () => Promise<Announcement[]>;
  saveAnnouncement: (item: Omit<Announcement, 'createdAt'>) => Promise<void>;
  listAllUsers: () => Promise<UserProfile[]>;
  updateUserRoleAndStatus: (uid: string, role: UserRole, status: AccountStatus, actorId: string) => Promise<void>;
  listAuditEvents: () => Promise<AuditEvent[]>;
  publishSampleCurriculumToCloud?: (actorId: string, actorName: string) => Promise<number>;
}

const LOCAL_STORAGE_KEY = 'meridian_local_dev_db_v1';

interface LocalDbShape {
  subjects: Subject[];
  courses: Course[];
  lessons: Lesson[];
  enrollments: Enrollment[];
  notes: LessonNote[];
  attempts: AssessmentAttempt[];
  classes: Classroom[];
  assignments: Assignment[];
  submissions: Submission[];
  guardianLinks: GuardianLink[];
  notifications: NotificationItem[];
  announcements: Announcement[];
  users: UserProfile[];
  auditEvents: AuditEvent[];
}

function createInitialLocalDb(): LocalDbShape {
  return {
    subjects: SAMPLE_SUBJECTS,
    courses: SAMPLE_COURSES,
    lessons: SAMPLE_LESSONS,
    enrollments: [
      {
        id: 'local-student_course-functions-calculus',
        userId: 'local-student',
        courseId: 'course-functions-calculus',
        progressPercent: 50,
        completedLessonIds: ['lesson-quadratic-transforms'],
        lastLessonId: 'lesson-instantaneous-rate',
        lastSectionIndex: 1,
        enrolledAt: '2026-12-01T10:00:00.000Z',
        updatedAt: '2026-12-06T15:30:00.000Z',
      },
    ],
    notes: [
      {
        id: 'local-student_lesson-quadratic-transforms',
        userId: 'local-student',
        courseId: 'course-functions-calculus',
        lessonId: 'lesson-quadratic-transforms',
        content: 'Remember: (x + 4) means h = -4, shifting the vertex 4 units left.',
        bookmarked: true,
        updatedAt: '2026-12-05T14:20:00.000Z',
      },
    ],
    attempts: [
      {
        id: 'attempt-sample-1',
        userId: 'local-student',
        assessmentId: 'assess-calc-unit1',
        courseId: 'course-functions-calculus',
        scorePercent: 80,
        earnedPoints: 60,
        totalPoints: 75,
        status: 'submitted',
        submittedAt: '2026-12-06T16:00:00.000Z',
      },
    ],
    classes: [
      {
        id: 'class-stem-10a',
        name: 'AP Calculus & Modeling — Section A',
        teacherId: 'local-teacher',
        teacherName: 'Prof. Elena Rostova (Sample)',
        subjectId: 'subj-math',
        joinCode: 'MERIDIAN10A',
        createdAt: '2026-11-20T09:00:00.000Z',
      },
    ],
    assignments: [
      {
        id: 'assign-parabola-lab',
        classId: 'class-stem-10a',
        courseId: 'course-functions-calculus',
        teacherId: 'local-teacher',
        title: 'Vertex Form Transformation Reflection',
        instructions: 'Explore the Function Studio and explain how parameter a affects both concavity and rate of change at x = h + 1.',
        dueAt: '2026-12-14T23:59:00.000Z',
        maxPoints: 20,
        status: 'published',
        createdAt: '2026-12-02T09:00:00.000Z',
      },
    ],
    submissions: [
      {
        id: 'sub-sample-1',
        assignmentId: 'assign-parabola-lab',
        teacherId: 'local-teacher',
        studentId: 'local-student',
        studentName: 'Maya Lin (Sample Student)',
        content: 'Doubling |a| doubles the vertical distance from the vertex at x = h + 1, making the parabola narrower and steepening the secant slope.',
        status: 'submitted',
        submittedAt: '2026-12-06T17:15:00.000Z',
      },
    ],
    guardianLinks: [
      {
        id: 'local-parent_local-student',
        guardianId: 'local-parent',
        studentId: 'local-student',
        studentName: 'Maya Lin (Sample Student)',
        status: 'approved',
        createdAt: '2026-11-25T12:00:00.000Z',
      },
    ],
    notifications: [
      {
        id: 'notif-local-1',
        userId: 'local-student',
        title: 'New Lab Assignment Posted',
        message: 'Vertex Form Transformation Reflection is open in AP Calculus & Modeling.',
        category: 'assignment',
        read: false,
        createdAt: '2026-12-06T09:00:00.000Z',
      },
    ],
    announcements: [
      {
        id: 'ann-welcome',
        title: 'Winter Term Visual Learning Studio',
        body: 'Interactive Mathematics, Physics Kinematics, Atomic Shells, Eukaryotic Cell, and JavaScript Worker sandboxes are active across all secondary STEM courses.',
        audience: 'all',
        status: 'published',
        authorId: 'local-admin',
        authorName: 'Platform Administration',
        createdAt: '2026-12-01T08:00:00.000Z',
      },
    ],
    users: [
      {
        uid: 'local-student',
        displayName: 'Maya Lin (Sample Student)',
        role: 'student',
        gradeLevel: 'Grade 11',
        studyGoalMinutesPerWeek: 180,
        status: 'active',
        createdAt: '2026-11-20T09:00:00.000Z',
        updatedAt: '2026-12-06T09:00:00.000Z',
      },
      {
        uid: 'local-teacher',
        displayName: 'Prof. Elena Rostova (Sample Teacher)',
        role: 'teacher',
        gradeLevel: 'STEM Faculty',
        studyGoalMinutesPerWeek: 120,
        status: 'active',
        createdAt: '2026-11-20T09:00:00.000Z',
        updatedAt: '2026-12-06T09:00:00.000Z',
      },
      {
        uid: 'local-parent',
        displayName: 'David Lin (Sample Guardian)',
        role: 'parent',
        gradeLevel: 'Guardian',
        studyGoalMinutesPerWeek: 60,
        status: 'active',
        createdAt: '2026-11-20T09:00:00.000Z',
        updatedAt: '2026-12-06T09:00:00.000Z',
      },
      {
        uid: 'local-admin',
        displayName: 'Jordan Vance (Sample Admin)',
        role: 'admin',
        gradeLevel: 'District Admin',
        studyGoalMinutesPerWeek: 60,
        status: 'active',
        createdAt: '2026-11-20T09:00:00.000Z',
        updatedAt: '2026-12-06T09:00:00.000Z',
      },
    ],
    auditEvents: [
      {
        id: 'audit-init',
        actorId: 'local-admin',
        action: 'LOCAL_SANDBOX_INITIALIZED',
        targetPath: 'localStorage/meridian_local_dev_db_v1',
        summary: 'Local Development Mode seeded with clearly marked sample curriculum & profiles.',
        createdAt: '2026-12-01T08:00:00.000Z',
      },
    ],
  };
}

function readLocalDb(): LocalDbShape {
  try {
    const raw = window.localStorage.getItem(LOCAL_STORAGE_KEY);
    if (!raw) {
      const initial = createInitialLocalDb();
      window.localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(initial));
      return initial;
    }
    return JSON.parse(raw) as LocalDbShape;
  } catch {
    return createInitialLocalDb();
  }
}

function writeLocalDb(next: LocalDbShape) {
  window.localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(next));
}

export function resetLocalDevDatabase() {
  const fresh = createInitialLocalDb();
  writeLocalDb(fresh);
}

export const localDevDataProvider: LearningDataProvider = {
  mode: 'local-dev',
  async listSubjects(includeArchived = false) {
    const dbState = readLocalDb();
    return dbState.subjects
      .filter((s) => includeArchived || s.status === 'published')
      .sort((a, b) => (a.order ?? 99) - (b.order ?? 99));
  },
  async saveSubject(subject, actorId) {
    const dbState = readLocalDb();
    const now = new Date().toISOString();
    const idx = dbState.subjects.findIndex((s) => s.id === subject.id);
    const full: Subject = { ...subject, createdBy: subject.createdBy || actorId, createdAt: now };
    if (idx >= 0) dbState.subjects[idx] = full;
    else dbState.subjects.push(full);
    writeLocalDb(dbState);
  },
  async listCourses(options) {
    const dbState = readLocalDb();
    return dbState.courses.filter((c) => {
      if (options?.authorId) return c.authorId === options.authorId;
      if (options?.includeUnpublished) return true;
      return c.status === 'published';
    });
  },
  async saveCourse(course, isNew) {
    const dbState = readLocalDb();
    const now = new Date().toISOString();
    const idx = dbState.courses.findIndex((c) => c.id === course.id);
    const existing = idx >= 0 ? dbState.courses[idx] : undefined;
    const record: Course = {
      ...course,
      createdAt: isNew || !existing ? now : existing.createdAt,
      updatedAt: now,
    };
    if (idx >= 0) dbState.courses[idx] = record;
    else dbState.courses.unshift(record);
    writeLocalDb(dbState);
  },
  async deleteCourse(courseId) {
    const dbState = readLocalDb();
    dbState.courses = dbState.courses.filter((c) => c.id !== courseId);
    dbState.lessons = dbState.lessons.filter((l) => l.courseId !== courseId);
    writeLocalDb(dbState);
  },
  async listLessons(courseId, includeUnpublished = false) {
    const dbState = readLocalDb();
    return dbState.lessons
      .filter((l) => l.courseId === courseId && (includeUnpublished || l.status === 'published'))
      .sort((a, b) => a.order - b.order);
  },
  async saveLesson(lesson, isNew) {
    const dbState = readLocalDb();
    const now = new Date().toISOString();
    const idx = dbState.lessons.findIndex((l) => l.id === lesson.id);
    const existing = idx >= 0 ? dbState.lessons[idx] : undefined;
    const record: Lesson = {
      ...lesson,
      createdAt: isNew || !existing ? now : existing.createdAt,
      updatedAt: now,
    };
    if (idx >= 0) dbState.lessons[idx] = record;
    else dbState.lessons.push(record);
    const courseIdx = dbState.courses.findIndex((c) => c.id === lesson.courseId);
    if (courseIdx >= 0) {
      dbState.courses[courseIdx].lessonCount = dbState.lessons.filter(
        (l) => l.courseId === lesson.courseId && l.status === 'published',
      ).length;
    }
    writeLocalDb(dbState);
  },
  async listAssessments(courseId) {
    return courseId ? SAMPLE_ASSESSMENTS.filter((a) => a.courseId === courseId) : SAMPLE_ASSESSMENTS;
  },
  async listEnrollments(userId) {
    const dbState = readLocalDb();
    return dbState.enrollments.filter((e) => e.userId === userId);
  },
  async enrollInCourse(userId, courseId, firstLessonId) {
    const dbState = readLocalDb();
    const id = `${userId}_${courseId}`;
    const existing = dbState.enrollments.find((e) => e.id === id);
    if (existing) return existing;
    const now = new Date().toISOString();
    const enrollment: Enrollment = {
      id,
      userId,
      courseId,
      progressPercent: 0,
      completedLessonIds: [],
      lastLessonId: firstLessonId,
      lastSectionIndex: 0,
      enrolledAt: now,
      updatedAt: now,
    };
    dbState.enrollments.unshift(enrollment);
    writeLocalDb(dbState);
    return enrollment;
  },
  async updateLessonProgress({ userId, courseId, lessonId, sectionIndex, markCompleted, totalLessons }) {
    const dbState = readLocalDb();
    const id = `${userId}_${courseId}`;
    const now = new Date().toISOString();
    let enrollment = dbState.enrollments.find((e) => e.id === id);
    if (!enrollment) {
      enrollment = {
        id,
        userId,
        courseId,
        progressPercent: 0,
        completedLessonIds: [],
        lastLessonId: lessonId,
        lastSectionIndex: sectionIndex,
        enrolledAt: now,
        updatedAt: now,
      };
      dbState.enrollments.unshift(enrollment);
    }
    const completedSet = new Set(enrollment.completedLessonIds);
    if (markCompleted) completedSet.add(lessonId);
    const completedLessonIds = Array.from(completedSet);
    const denom = Math.max(totalLessons, 1);
    const progressPercent = Math.min(100, Math.round((completedLessonIds.length / denom) * 100));
    enrollment.completedLessonIds = completedLessonIds;
    enrollment.progressPercent = progressPercent;
    enrollment.lastLessonId = lessonId;
    enrollment.lastSectionIndex = sectionIndex;
    enrollment.updatedAt = now;
    writeLocalDb(dbState);
    return { ...enrollment };
  },
  async getLessonNote(userId, lessonId) {
    const dbState = readLocalDb();
    return dbState.notes.find((n) => n.userId === userId && n.lessonId === lessonId) || null;
  },
  async listBookmarkedNotes(userId) {
    const dbState = readLocalDb();
    return dbState.notes.filter((n) => n.userId === userId && n.bookmarked);
  },
  async saveLessonNote(note) {
    const dbState = readLocalDb();
    const full: LessonNote = { ...note, updatedAt: new Date().toISOString() };
    const idx = dbState.notes.findIndex((n) => n.id === note.id);
    if (idx >= 0) dbState.notes[idx] = full;
    else dbState.notes.unshift(full);
    writeLocalDb(dbState);
    return full;
  },
  async listAttempts(userId) {
    const dbState = readLocalDb();
    return dbState.attempts
      .filter((a) => a.userId === userId)
      .sort((a, b) => b.submittedAt.localeCompare(a.submittedAt));
  },
  async submitAttempt(attempt) {
    const dbState = readLocalDb();
    const full: AssessmentAttempt = { ...attempt, submittedAt: new Date().toISOString() };
    dbState.attempts.unshift(full);
    writeLocalDb(dbState);
    return full;
  },
  async listClassrooms(teacherId) {
    const dbState = readLocalDb();
    return teacherId ? dbState.classes.filter((c) => c.teacherId === teacherId) : dbState.classes;
  },
  async createClassroom(classroom) {
    const dbState = readLocalDb();
    const full: Classroom = { ...classroom, createdAt: new Date().toISOString() };
    dbState.classes.unshift(full);
    writeLocalDb(dbState);
    return full;
  },
  async listAssignments(teacherId) {
    const dbState = readLocalDb();
    return teacherId
      ? dbState.assignments.filter((a) => a.teacherId === teacherId)
      : dbState.assignments.filter((a) => a.status === 'published');
  },
  async saveAssignment(assignment, isNew) {
    const dbState = readLocalDb();
    const now = new Date().toISOString();
    const idx = dbState.assignments.findIndex((a) => a.id === assignment.id);
    const full: Assignment = { ...assignment, createdAt: isNew || idx < 0 ? now : dbState.assignments[idx].createdAt };
    if (idx >= 0) dbState.assignments[idx] = full;
    else dbState.assignments.unshift(full);
    writeLocalDb(dbState);
  },
  async listSubmissions(assignmentId, studentOnlyId) {
    const dbState = readLocalDb();
    return dbState.submissions.filter(
      (s) => s.assignmentId === assignmentId && (!studentOnlyId || s.studentId === studentOnlyId),
    );
  },
  async submitAssignment(submission) {
    const dbState = readLocalDb();
    const full: Submission = {
      ...submission,
      status: 'submitted',
      submittedAt: new Date().toISOString(),
    };
    const idx = dbState.submissions.findIndex((s) => s.id === full.id);
    if (idx >= 0) dbState.submissions[idx] = full;
    else dbState.submissions.unshift(full);
    writeLocalDb(dbState);
    return full;
  },
  async gradeSubmission({ assignmentId, submissionId, score, feedback }) {
    const dbState = readLocalDb();
    const idx = dbState.submissions.findIndex((s) => s.assignmentId === assignmentId && s.id === submissionId);
    if (idx >= 0) {
      dbState.submissions[idx] = {
        ...dbState.submissions[idx],
        status: 'graded',
        score,
        feedback,
        gradedAt: new Date().toISOString(),
      };
      writeLocalDb(dbState);
    }
  },
  async listGuardianLinks(userId, role) {
    const dbState = readLocalDb();
    return dbState.guardianLinks.filter((l) =>
      role === 'parent' ? l.guardianId === userId : l.studentId === userId,
    );
  },
  async requestGuardianLink(guardianId, studentId, studentName) {
    const dbState = readLocalDb();
    const id = `${guardianId}_${studentId}`;
    const link: GuardianLink = {
      id,
      guardianId,
      studentId,
      studentName,
      status: 'pending',
      createdAt: new Date().toISOString(),
    };
    dbState.guardianLinks.unshift(link);
    writeLocalDb(dbState);
    return link;
  },
  async updateGuardianLinkStatus(linkId, status) {
    const dbState = readLocalDb();
    const idx = dbState.guardianLinks.findIndex((l) => l.id === linkId);
    if (idx >= 0) {
      dbState.guardianLinks[idx].status = status;
      writeLocalDb(dbState);
    }
  },
  async listNotifications(userId) {
    const dbState = readLocalDb();
    return dbState.notifications.filter((n) => n.userId === userId);
  },
  async markNotificationRead(userId, notificationId) {
    const dbState = readLocalDb();
    const idx = dbState.notifications.findIndex((n) => n.id === notificationId && n.userId === userId);
    if (idx >= 0) {
      dbState.notifications[idx].read = true;
      writeLocalDb(dbState);
    }
  },
  async createNotification(item) {
    const dbState = readLocalDb();
    dbState.notifications.unshift({ ...item, createdAt: new Date().toISOString() });
    writeLocalDb(dbState);
  },
  async listAnnouncements() {
    const dbState = readLocalDb();
    return dbState.announcements.filter((a) => a.status === 'published');
  },
  async saveAnnouncement(item) {
    const dbState = readLocalDb();
    dbState.announcements.unshift({ ...item, createdAt: new Date().toISOString() });
    writeLocalDb(dbState);
  },
  async listAllUsers() {
    return readLocalDb().users;
  },
  async updateUserRoleAndStatus(uid, role, status, actorId) {
    const dbState = readLocalDb();
    const idx = dbState.users.findIndex((u) => u.uid === uid);
    if (idx >= 0) {
      dbState.users[idx] = { ...dbState.users[idx], role, status, updatedAt: new Date().toISOString() };
      dbState.auditEvents.unshift({
        id: `audit-${Date.now()}`,
        actorId,
        action: 'UPDATE_USER_ROLE_STATUS',
        targetPath: `users/${uid}`,
        summary: `Updated role to ${role} and status to ${status}.`,
        createdAt: new Date().toISOString(),
      });
      writeLocalDb(dbState);
    }
  },
  async listAuditEvents() {
    return readLocalDb().auditEvents;
  },
};

function requireFirestore() {
  if (!isFirebaseConfigured || !db) {
    throw new Error('Firebase Firestore is not configured.');
  }
  return db;
}

export const firestoreDataProvider: LearningDataProvider = {
  mode: 'cloud',
  async listSubjects(includeArchived = false) {
    const firestore = requireFirestore();
    try {
      const q = includeArchived
        ? query(collection(firestore, 'subjects'), limit(50))
        : query(collection(firestore, 'subjects'), where('status', '==', 'published'), limit(50));
      const snap = await getDocs(q);
      if (snap.empty) {
        return SAMPLE_SUBJECTS;
      }
      return snap.docs.map((d) => {
        const data = d.data();
        return { ...(data as Subject), id: d.id, createdAt: toIso(data.createdAt) };
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'subjects');
    }
  },
  async saveSubject(subject, actorId) {
    const firestore = requireFirestore();
    try {
      await setDoc(doc(firestore, 'subjects', subject.id), {
        id: subject.id,
        name: subject.name,
        slug: subject.slug,
        description: subject.description ?? '',
        educationLevel: subject.educationLevel,
        status: subject.status,
        order: subject.order ?? 10,
        createdBy: actorId,
        createdAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `subjects/${subject.id}`);
    }
  },
  async listCourses(options) {
    const firestore = requireFirestore();
    try {
      const q = options?.authorId
        ? query(collection(firestore, 'courses'), where('authorId', '==', options.authorId), limit(50))
        : options?.includeUnpublished
        ? query(collection(firestore, 'courses'), limit(50))
        : query(collection(firestore, 'courses'), where('status', '==', 'published'), limit(50));
      const snap = await getDocs(q);
      if (snap.empty && !options?.authorId) {
        return SAMPLE_COURSES;
      }
      return snap.docs.map((d) => {
        const data = d.data();
        return {
          ...(data as Course),
          id: d.id,
          createdAt: toIso(data.createdAt),
          updatedAt: toIso(data.updatedAt),
        };
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'courses');
    }
  },
  async saveCourse(course, isNew) {
    const firestore = requireFirestore();
    const path = `courses/${course.id}`;
    try {
      if (isNew) {
        await setDoc(doc(firestore, 'courses', course.id), {
          id: course.id,
          subjectId: course.subjectId,
          title: course.title,
          description: course.description,
          educationLevel: course.educationLevel,
          gradeBand: course.gradeBand ?? 'All Grades',
          status: course.status,
          authorId: course.authorId,
          authorName: course.authorName,
          thumbnailUrl: course.thumbnailUrl ?? '',
          estimatedMinutes: course.estimatedMinutes ?? 30,
          lessonCount: course.lessonCount ?? 0,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else {
        await updateDoc(doc(firestore, 'courses', course.id), {
          subjectId: course.subjectId,
          title: course.title,
          description: course.description,
          educationLevel: course.educationLevel,
          gradeBand: course.gradeBand ?? 'All Grades',
          status: course.status,
          thumbnailUrl: course.thumbnailUrl ?? '',
          estimatedMinutes: course.estimatedMinutes ?? 30,
          lessonCount: course.lessonCount ?? 0,
          updatedAt: serverTimestamp(),
        });
      }
    } catch (error) {
      handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
    }
  },
  async deleteCourse(courseId) {
    const firestore = requireFirestore();
    try {
      await deleteDoc(doc(firestore, 'courses', courseId));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `courses/${courseId}`);
    }
  },
  async listLessons(courseId, includeUnpublished = false) {
    const firestore = requireFirestore();
    const path = `courses/${courseId}/lessons`;
    try {
      const q = includeUnpublished
        ? query(collection(firestore, path), limit(50))
        : query(collection(firestore, path), where('status', '==', 'published'), limit(50));
      const snap = await getDocs(q);
      if (snap.empty && !includeUnpublished) {
        return SAMPLE_LESSONS.filter((l) => l.courseId === courseId);
      }
      return snap.docs
        .map((d) => {
          const data = d.data();
          return {
            ...(data as Lesson),
            id: d.id,
            createdAt: toIso(data.createdAt),
            updatedAt: toIso(data.updatedAt),
          };
        })
        .sort((a, b) => a.order - b.order);
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  },
  async saveLesson(lesson, isNew) {
    const firestore = requireFirestore();
    const path = `courses/${lesson.courseId}/lessons/${lesson.id}`;
    try {
      if (isNew) {
        await setDoc(doc(firestore, `courses/${lesson.courseId}/lessons`, lesson.id), {
          id: lesson.id,
          courseId: lesson.courseId,
          unitTitle: lesson.unitTitle,
          title: lesson.title,
          summary: lesson.summary ?? '',
          objectives: lesson.objectives ?? [],
          blocks: lesson.blocks ?? [],
          order: lesson.order,
          estimatedMinutes: lesson.estimatedMinutes ?? 15,
          status: lesson.status,
          authorId: lesson.authorId,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else {
        await updateDoc(doc(firestore, `courses/${lesson.courseId}/lessons`, lesson.id), {
          unitTitle: lesson.unitTitle,
          title: lesson.title,
          summary: lesson.summary ?? '',
          objectives: lesson.objectives ?? [],
          blocks: lesson.blocks ?? [],
          order: lesson.order,
          estimatedMinutes: lesson.estimatedMinutes ?? 15,
          status: lesson.status,
          updatedAt: serverTimestamp(),
        });
      }
    } catch (error) {
      handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
    }
  },
  async listAssessments(courseId) {
    return courseId ? SAMPLE_ASSESSMENTS.filter((a) => a.courseId === courseId) : SAMPLE_ASSESSMENTS;
  },
  async listEnrollments(userId) {
    const firestore = requireFirestore();
    try {
      const q = query(collection(firestore, 'enrollments'), where('userId', '==', userId), limit(50));
      const snap = await getDocs(q);
      return snap.docs.map((d) => {
        const data = d.data();
        return {
          ...(data as Enrollment),
          id: d.id,
          enrolledAt: toIso(data.enrolledAt),
          updatedAt: toIso(data.updatedAt),
        };
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'enrollments');
    }
  },
  async enrollInCourse(userId, courseId, firstLessonId) {
    const firestore = requireFirestore();
    const id = sanitizeId(`${userId}_${courseId}`);
    const refDoc = doc(firestore, 'enrollments', id);
    try {
      const snap = await getDoc(refDoc);
      if (snap.exists()) {
        const data = snap.data();
        return {
          ...(data as Enrollment),
          id: snap.id,
          enrolledAt: toIso(data.enrolledAt),
          updatedAt: toIso(data.updatedAt),
        };
      }
      await setDoc(refDoc, {
        id,
        userId,
        courseId,
        progressPercent: 0,
        completedLessonIds: [],
        lastLessonId: firstLessonId ?? '',
        lastSectionIndex: 0,
        enrolledAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return {
        id,
        userId,
        courseId,
        progressPercent: 0,
        completedLessonIds: [],
        lastLessonId: firstLessonId,
        lastSectionIndex: 0,
        enrolledAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `enrollments/${id}`);
    }
  },
  async updateLessonProgress({ userId, courseId, lessonId, sectionIndex, markCompleted, totalLessons }) {
    const firestore = requireFirestore();
    const id = sanitizeId(`${userId}_${courseId}`);
    const refDoc = doc(firestore, 'enrollments', id);
    try {
      const snap = await getDoc(refDoc);
      let existingIds: string[] = [];
      let enrolledAt = new Date().toISOString();
      if (!snap.exists()) {
        const completed = markCompleted ? [lessonId] : [];
        const pct = Math.min(100, Math.round((completed.length / Math.max(totalLessons, 1)) * 100));
        await setDoc(refDoc, {
          id,
          userId,
          courseId,
          progressPercent: pct,
          completedLessonIds: completed,
          lastLessonId: lessonId,
          lastSectionIndex: sectionIndex,
          enrolledAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        return {
          id,
          userId,
          courseId,
          progressPercent: pct,
          completedLessonIds: completed,
          lastLessonId: lessonId,
          lastSectionIndex: sectionIndex,
          enrolledAt,
          updatedAt: enrolledAt,
        };
      }
      const data = snap.data();
      existingIds = Array.isArray(data.completedLessonIds) ? data.completedLessonIds : [];
      enrolledAt = toIso(data.enrolledAt);
      const nextSet = new Set(existingIds);
      if (markCompleted) nextSet.add(lessonId);
      const completedLessonIds = Array.from(nextSet);
      const progressPercent = Math.min(100, Math.round((completedLessonIds.length / Math.max(totalLessons, 1)) * 100));
      await updateDoc(refDoc, {
        progressPercent,
        completedLessonIds,
        lastLessonId: lessonId,
        lastSectionIndex: sectionIndex,
        updatedAt: serverTimestamp(),
      });
      return {
        id,
        userId,
        courseId,
        progressPercent,
        completedLessonIds,
        lastLessonId: lessonId,
        lastSectionIndex: sectionIndex,
        enrolledAt,
        updatedAt: new Date().toISOString(),
      };
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `enrollments/${id}`);
    }
  },
  async getLessonNote(userId, lessonId) {
    const firestore = requireFirestore();
    const id = sanitizeId(`${userId}_${lessonId}`);
    try {
      const snap = await getDoc(doc(firestore, `users/${userId}/notes`, id));
      if (!snap.exists()) return null;
      const data = snap.data();
      return { ...(data as LessonNote), id: snap.id, updatedAt: toIso(data.updatedAt) };
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, `users/${userId}/notes/${id}`);
    }
  },
  async listBookmarkedNotes(userId) {
    const firestore = requireFirestore();
    try {
      const q = query(
        collection(firestore, `users/${userId}/notes`),
        where('bookmarked', '==', true),
        limit(50),
      );
      const snap = await getDocs(q);
      return snap.docs.map((d) => ({
        ...(d.data() as LessonNote),
        id: d.id,
        updatedAt: toIso(d.data().updatedAt),
      }));
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, `users/${userId}/notes`);
    }
  },
  async saveLessonNote(note) {
    const firestore = requireFirestore();
    const id = sanitizeId(note.id);
    const refDoc = doc(firestore, `users/${note.userId}/notes`, id);
    try {
      const existingSnap = await getDoc(refDoc);
      if (existingSnap.exists()) {
        await updateDoc(refDoc, {
          content: note.content,
          bookmarked: note.bookmarked,
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(refDoc, {
          id,
          userId: note.userId,
          courseId: note.courseId,
          lessonId: note.lessonId,
          content: note.content,
          bookmarked: note.bookmarked,
          updatedAt: serverTimestamp(),
        });
      }
      return { ...note, id, updatedAt: new Date().toISOString() };
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `users/${note.userId}/notes/${id}`);
    }
  },
  async listAttempts(userId) {
    const firestore = requireFirestore();
    try {
      const q = query(collection(firestore, 'attempts'), where('userId', '==', userId), limit(50));
      const snap = await getDocs(q);
      return snap.docs
        .map((d) => ({
          ...(d.data() as AssessmentAttempt),
          id: d.id,
          submittedAt: toIso(d.data().submittedAt),
        }))
        .sort((a, b) => b.submittedAt.localeCompare(a.submittedAt));
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'attempts');
    }
  },
  async submitAttempt(attempt) {
    const firestore = requireFirestore();
    try {
      await setDoc(doc(firestore, 'attempts', attempt.id), {
        id: attempt.id,
        userId: attempt.userId,
        assessmentId: attempt.assessmentId,
        courseId: attempt.courseId,
        scorePercent: attempt.scorePercent,
        earnedPoints: attempt.earnedPoints,
        totalPoints: attempt.totalPoints,
        status: 'submitted',
        submittedAt: serverTimestamp(),
      });
      return { ...attempt, status: 'submitted', submittedAt: new Date().toISOString() };
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `attempts/${attempt.id}`);
    }
  },
  async listClassrooms(teacherId) {
    const firestore = requireFirestore();
    try {
      const q = teacherId
        ? query(collection(firestore, 'classes'), where('teacherId', '==', teacherId), limit(50))
        : query(collection(firestore, 'classes'), limit(50));
      const snap = await getDocs(q);
      return snap.docs.map((d) => ({
        ...(d.data() as Classroom),
        id: d.id,
        createdAt: toIso(d.data().createdAt),
      }));
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'classes');
    }
  },
  async createClassroom(classroom) {
    const firestore = requireFirestore();
    try {
      await setDoc(doc(firestore, 'classes', classroom.id), {
        id: classroom.id,
        name: classroom.name,
        teacherId: classroom.teacherId,
        teacherName: classroom.teacherName,
        subjectId: classroom.subjectId,
        joinCode: classroom.joinCode,
        createdAt: serverTimestamp(),
      });
      return { ...classroom, createdAt: new Date().toISOString() };
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `classes/${classroom.id}`);
    }
  },
  async listAssignments(teacherId) {
    const firestore = requireFirestore();
    try {
      const q = teacherId
        ? query(collection(firestore, 'assignments'), where('teacherId', '==', teacherId), limit(50))
        : query(collection(firestore, 'assignments'), where('status', '==', 'published'), limit(50));
      const snap = await getDocs(q);
      return snap.docs.map((d) => ({
        ...(d.data() as Assignment),
        id: d.id,
        createdAt: toIso(d.data().createdAt),
      }));
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'assignments');
    }
  },
  async saveAssignment(assignment, isNew) {
    const firestore = requireFirestore();
    try {
      if (isNew) {
        await setDoc(doc(firestore, 'assignments', assignment.id), {
          id: assignment.id,
          classId: assignment.classId,
          courseId: assignment.courseId,
          teacherId: assignment.teacherId,
          title: assignment.title,
          instructions: assignment.instructions ?? '',
          dueAt: assignment.dueAt ?? '',
          maxPoints: assignment.maxPoints,
          status: assignment.status,
          createdAt: serverTimestamp(),
        });
      } else {
        await updateDoc(doc(firestore, 'assignments', assignment.id), {
          title: assignment.title,
          instructions: assignment.instructions ?? '',
          dueAt: assignment.dueAt ?? '',
          maxPoints: assignment.maxPoints,
          status: assignment.status,
        });
      }
    } catch (error) {
      handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, `assignments/${assignment.id}`);
    }
  },
  async listSubmissions(assignmentId, studentOnlyId) {
    const firestore = requireFirestore();
    const path = `assignments/${assignmentId}/submissions`;
    try {
      const q = studentOnlyId
        ? query(collection(firestore, path), where('studentId', '==', studentOnlyId), limit(50))
        : query(collection(firestore, path), limit(50));
      const snap = await getDocs(q);
      return snap.docs.map((d) => ({
        ...(d.data() as Submission),
        id: d.id,
        submittedAt: toIso(d.data().submittedAt),
        gradedAt: d.data().gradedAt ? toIso(d.data().gradedAt) : undefined,
      }));
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  },
  async submitAssignment(submission) {
    const firestore = requireFirestore();
    const path = `assignments/${submission.assignmentId}/submissions/${submission.id}`;
    try {
      await setDoc(doc(firestore, `assignments/${submission.assignmentId}/submissions`, submission.id), {
        id: submission.id,
        assignmentId: submission.assignmentId,
        teacherId: submission.teacherId,
        studentId: submission.studentId,
        studentName: submission.studentName,
        content: submission.content,
        ...(submission.attachmentName ? { attachmentName: submission.attachmentName } : {}),
        status: 'submitted',
        submittedAt: serverTimestamp(),
      });
      return { ...submission, status: 'submitted', submittedAt: new Date().toISOString() };
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  },
  async gradeSubmission({ assignmentId, submissionId, score, feedback }) {
    const firestore = requireFirestore();
    const path = `assignments/${assignmentId}/submissions/${submissionId}`;
    try {
      await updateDoc(doc(firestore, `assignments/${assignmentId}/submissions`, submissionId), {
        status: 'graded',
        score,
        feedback,
        gradedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  },
  async listGuardianLinks(userId, role) {
    const firestore = requireFirestore();
    try {
      const field = role === 'parent' ? 'guardianId' : 'studentId';
      const q = query(collection(firestore, 'guardianLinks'), where(field, '==', userId), limit(25));
      const snap = await getDocs(q);
      return snap.docs.map((d) => ({
        ...(d.data() as GuardianLink),
        id: d.id,
        createdAt: toIso(d.data().createdAt),
      }));
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'guardianLinks');
    }
  },
  async requestGuardianLink(guardianId, studentId, studentName) {
    const firestore = requireFirestore();
    const id = `${guardianId}_${studentId}`;
    try {
      await setDoc(doc(firestore, 'guardianLinks', id), {
        id,
        guardianId,
        studentId,
        studentName,
        status: 'pending',
        createdAt: serverTimestamp(),
      });
      return {
        id,
        guardianId,
        studentId,
        studentName,
        status: 'pending',
        createdAt: new Date().toISOString(),
      };
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `guardianLinks/${id}`);
    }
  },
  async updateGuardianLinkStatus(linkId, status) {
    const firestore = requireFirestore();
    try {
      await updateDoc(doc(firestore, 'guardianLinks', linkId), { status });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `guardianLinks/${linkId}`);
    }
  },
  async listNotifications(userId) {
    const firestore = requireFirestore();
    const path = `users/${userId}/notifications`;
    try {
      const q = query(collection(firestore, path), orderBy('createdAt', 'desc'), limit(25));
      const snap = await getDocs(q);
      return snap.docs.map((d) => ({
        ...(d.data() as NotificationItem),
        id: d.id,
        createdAt: toIso(d.data().createdAt),
      }));
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  },
  async markNotificationRead(userId, notificationId) {
    const firestore = requireFirestore();
    try {
      await updateDoc(doc(firestore, `users/${userId}/notifications`, notificationId), { read: true });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `users/${userId}/notifications/${notificationId}`);
    }
  },
  async createNotification(item) {
    const firestore = requireFirestore();
    try {
      await setDoc(doc(firestore, `users/${item.userId}/notifications`, item.id), {
        id: item.id,
        userId: item.userId,
        title: item.title,
        message: item.message,
        category: item.category,
        read: false,
        createdAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `users/${item.userId}/notifications/${item.id}`);
    }
  },
  async listAnnouncements() {
    const firestore = requireFirestore();
    try {
      const q = query(collection(firestore, 'announcements'), where('status', '==', 'published'), limit(20));
      const snap = await getDocs(q);
      return snap.docs.map((d) => ({
        ...(d.data() as Announcement),
        id: d.id,
        createdAt: toIso(d.data().createdAt),
      }));
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'announcements');
    }
  },
  async saveAnnouncement(item) {
    const firestore = requireFirestore();
    try {
      await setDoc(doc(firestore, 'announcements', item.id), {
        id: item.id,
        title: item.title,
        body: item.body,
        audience: item.audience,
        status: item.status,
        authorId: item.authorId,
        authorName: item.authorName,
        createdAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `announcements/${item.id}`);
    }
  },
  async listAllUsers() {
    const firestore = requireFirestore();
    try {
      const q = query(collection(firestore, 'users'), limit(50));
      const snap = await getDocs(q);
      return snap.docs.map((d) => ({
        ...(d.data() as UserProfile),
        uid: d.id,
        createdAt: toIso(d.data().createdAt),
        updatedAt: toIso(d.data().updatedAt),
      }));
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'users');
    }
  },
  async updateUserRoleAndStatus(uid, role, status, actorId) {
    const firestore = requireFirestore();
    try {
      await updateDoc(doc(firestore, 'users', uid), {
        role,
        status,
        updatedAt: serverTimestamp(),
      });
      if (role === 'admin') {
        await setDoc(doc(firestore, 'admins', uid), {
          uid,
          grantedBy: actorId,
          createdAt: serverTimestamp(),
        });
      }
      const eventId = `audit-${Date.now()}`;
      await setDoc(doc(firestore, 'auditEvents', eventId), {
        id: eventId,
        actorId,
        action: 'UPDATE_USER_ROLE_STATUS',
        targetPath: `users/${uid}`,
        summary: `Updated role to ${role} and status to ${status}.`,
        createdAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
    }
  },
  async listAuditEvents() {
    const firestore = requireFirestore();
    try {
      const q = query(collection(firestore, 'auditEvents'), orderBy('createdAt', 'desc'), limit(30));
      const snap = await getDocs(q);
      return snap.docs.map((d) => ({
        ...(d.data() as AuditEvent),
        id: d.id,
        createdAt: toIso(d.data().createdAt),
      }));
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'auditEvents');
    }
  },
  async publishSampleCurriculumToCloud(actorId, actorName) {
    const firestore = requireFirestore();
    try {
      const batch = writeBatch(firestore);
      let count = 0;
      for (const subj of SAMPLE_SUBJECTS.slice(0, 4)) {
        batch.set(doc(firestore, 'subjects', subj.id), {
          id: subj.id,
          name: subj.name,
          slug: subj.slug,
          description: subj.description ?? '',
          educationLevel: subj.educationLevel,
          status: 'published',
          order: subj.order ?? 1,
          createdBy: actorId,
          createdAt: serverTimestamp(),
        });
        count += 1;
      }
      for (const course of SAMPLE_COURSES.slice(0, 4)) {
        batch.set(doc(firestore, 'courses', course.id), {
          id: course.id,
          subjectId: course.subjectId,
          title: course.title,
          description: course.description,
          educationLevel: course.educationLevel,
          gradeBand: course.gradeBand ?? 'All Grades',
          status: 'published',
          authorId: actorId,
          authorName: actorName,
          thumbnailUrl: course.thumbnailUrl ?? '',
          estimatedMinutes: course.estimatedMinutes ?? 60,
          lessonCount: course.lessonCount ?? 1,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        count += 1;
      }
      await batch.commit();
      // Publish lessons for those courses in a small follow-up batch
      const lessonBatch = writeBatch(firestore);
      for (const lesson of SAMPLE_LESSONS.slice(0, 6)) {
        lessonBatch.set(doc(firestore, `courses/${lesson.courseId}/lessons`, lesson.id), {
          id: lesson.id,
          courseId: lesson.courseId,
          unitTitle: lesson.unitTitle,
          title: lesson.title,
          summary: lesson.summary ?? '',
          objectives: lesson.objectives ?? [],
          blocks: lesson.blocks ?? [],
          order: lesson.order,
          estimatedMinutes: lesson.estimatedMinutes ?? 20,
          status: 'published',
          authorId: actorId,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        count += 1;
      }
      await lessonBatch.commit();
      return count;
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'curriculum-seed');
    }
  },
};

export function getDataProvider(mode: 'cloud' | 'local-dev'): LearningDataProvider {
  if (mode === 'cloud' && isFirebaseConfigured && db) {
    return firestoreDataProvider;
  }
  return localDevDataProvider;
}

export async function loadPrivateInfo(userId: string, mode: 'cloud' | 'local-dev'): Promise<UserPrivateInfo | null> {
  if (mode !== 'cloud' || !isFirebaseConfigured || !db) {
    return {
      uid: userId,
      email: `${userId}@local-sandbox.example`,
      guardianInviteCode: `MRD-${userId.slice(-4).toUpperCase()}`,
      emailNotifications: true,
      updatedAt: new Date().toISOString(),
    };
  }
  try {
    const snap = await getDoc(doc(db, `users/${userId}/private`, 'info'));
    if (!snap.exists()) return null;
    const data = snap.data();
    return { ...(data as UserPrivateInfo), updatedAt: toIso(data.updatedAt) };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `users/${userId}/private/info`);
  }
}
