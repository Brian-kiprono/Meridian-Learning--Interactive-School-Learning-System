export type UserRole = 'student' | 'teacher' | 'parent' | 'admin';
export type AccountStatus = 'active' | 'suspended';
export type EducationLevel = 'primary' | 'secondary' | 'advanced';
export type ContentStatus = 'draft' | 'published' | 'archived';

export interface UserProfile {
  uid: string;
  displayName: string;
  role: UserRole;
  gradeLevel?: string;
  bio?: string;
  studyGoalMinutesPerWeek?: number;
  status: AccountStatus;
  createdAt: string;
  updatedAt: string;
}

export interface UserPrivateInfo {
  uid: string;
  email: string;
  guardianInviteCode?: string;
  emailNotifications?: boolean;
  updatedAt: string;
}

export interface Subject {
  id: string;
  name: string;
  slug: string;
  description?: string;
  educationLevel: EducationLevel;
  status: 'published' | 'archived';
  order?: number;
  createdBy: string;
  createdAt: string;
}

export interface Course {
  id: string;
  subjectId: string;
  title: string;
  description: string;
  educationLevel: EducationLevel;
  gradeBand?: string;
  status: ContentStatus;
  authorId: string;
  authorName: string;
  thumbnailUrl?: string;
  estimatedMinutes?: number;
  lessonCount?: number;
  isSampleCatalog?: boolean;
  createdAt: string;
  updatedAt: string;
}

export type LessonBlockType =
  | 'prose'
  | 'formula'
  | 'example'
  | 'video'
  | 'simulation'
  | 'code'
  | 'check'
  | 'summary';

export type SimulationKind =
  | 'math-function'
  | 'math-fraction'
  | 'physics-projectile'
  | 'chemistry-atom'
  | 'biology-cell';

export interface LessonBlock {
  id: string;
  type: LessonBlockType;
  title: string;
  body?: string;
  latex?: string;
  steps?: string[];
  simulationKind?: SimulationKind;
  codeLanguage?: 'javascript' | 'python' | 'html' | 'css' | 'c' | 'java';
  starterCode?: string;
  expectedOutput?: string;
  videoTranscript?: string;
  videoDurationLabel?: string;
  questionPrompt?: string;
  options?: string[];
  correctIndex?: number;
  explanation?: string;
}

export interface Lesson {
  id: string;
  courseId: string;
  unitTitle: string;
  title: string;
  summary?: string;
  objectives?: string[];
  blocks?: LessonBlock[];
  order: number;
  estimatedMinutes?: number;
  status: ContentStatus;
  authorId: string;
  createdAt: string;
  updatedAt: string;
}

export interface Enrollment {
  id: string;
  userId: string;
  courseId: string;
  progressPercent: number;
  completedLessonIds: string[];
  lastLessonId?: string;
  lastSectionIndex?: number;
  enrolledAt: string;
  updatedAt: string;
}

export interface LessonNote {
  id: string;
  userId: string;
  courseId: string;
  lessonId: string;
  content: string;
  bookmarked: boolean;
  updatedAt: string;
}

export type QuestionType =
  | 'multiple-choice'
  | 'multiple-select'
  | 'true-false'
  | 'numerical'
  | 'fill-blank'
  | 'ordering'
  | 'short-answer';

export interface Question {
  id: string;
  type: QuestionType;
  prompt: string;
  latex?: string;
  hint?: string;
  points: number;
  options?: string[];
  correctIndices?: number[];
  correctNumber?: number;
  tolerance?: number;
  correctText?: string;
  correctOrder?: string[];
  explanation: string;
  topicTag: string;
}

export interface Assessment {
  id: string;
  courseId: string;
  title: string;
  kind: 'quiz' | 'exam';
  description: string;
  timeLimitMinutes?: number;
  retakesAllowed: boolean;
  questions: Question[];
}

export interface AssessmentAttempt {
  id: string;
  userId: string;
  assessmentId: string;
  courseId: string;
  scorePercent: number;
  earnedPoints: number;
  totalPoints: number;
  status: 'submitted' | 'graded';
  teacherFeedback?: string;
  submittedAt: string;
}

export interface Classroom {
  id: string;
  name: string;
  teacherId: string;
  teacherName: string;
  subjectId: string;
  joinCode: string;
  createdAt: string;
}

export interface ClassMember {
  userId: string;
  displayName: string;
  role: 'student' | 'teacher';
  joinedAt: string;
}

export interface Assignment {
  id: string;
  classId: string;
  courseId: string;
  teacherId: string;
  title: string;
  instructions?: string;
  dueAt?: string;
  maxPoints: number;
  status: 'draft' | 'published' | 'closed';
  createdAt: string;
}

export interface Submission {
  id: string;
  assignmentId: string;
  teacherId: string;
  studentId: string;
  studentName: string;
  content: string;
  attachmentName?: string;
  status: 'submitted' | 'graded';
  score?: number;
  feedback?: string;
  submittedAt: string;
  gradedAt?: string;
}

export interface NotificationItem {
  id: string;
  userId: string;
  title: string;
  message: string;
  category: 'assignment' | 'feedback' | 'announcement' | 'reminder' | 'account';
  read: boolean;
  createdAt: string;
}

export interface GuardianLink {
  id: string;
  guardianId: string;
  studentId: string;
  studentName: string;
  status: 'pending' | 'approved' | 'revoked';
  createdAt: string;
}

export interface Announcement {
  id: string;
  title: string;
  body: string;
  audience: 'all' | 'students' | 'teachers' | 'parents';
  status: 'published' | 'archived';
  authorId: string;
  authorName: string;
  createdAt: string;
}

export interface AuditEvent {
  id: string;
  actorId: string;
  action: string;
  targetPath: string;
  summary: string;
  createdAt: string;
}

export interface Recommendation {
  id: string;
  kind: 'continue' | 'review' | 'practice' | 'challenge' | 'prerequisite';
  title: string;
  reason: string;
  courseId: string;
  lessonId?: string;
  priority: number;
}

export interface AchievementBadge {
  id: string;
  title: string;
  description: string;
  earned: boolean;
  progressLabel: string;
}

export interface IntegrationStatus {
  name: string;
  configured: boolean;
  mode: 'production' | 'local-sandbox' | 'optional-unconfigured';
  detail: string;
}

export type DataMode = 'cloud' | 'local-dev';

export type AppView =
  | 'home'
  | 'catalog'
  | 'lesson'
  | 'studio'
  | 'programming'
  | 'assessment'
  | 'dashboard'
  | 'teacher'
  | 'parent'
  | 'admin'
  | 'account';
