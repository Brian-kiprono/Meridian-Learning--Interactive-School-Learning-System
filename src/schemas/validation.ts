import { z } from 'zod';

const idRegex = /^[a-zA-Z0-9_-]+$/;

export const idSchema = z
  .string()
  .min(1, 'Identifier is required')
  .max(128, 'Identifier exceeds maximum length')
  .regex(idRegex, 'Identifier may only contain letters, numbers, underscores, and hyphens');

export const profileUpdateSchema = z.object({
  displayName: z.string().trim().min(1, 'Display name is required').max(120),
  gradeLevel: z.string().trim().max(64).optional().default(''),
  bio: z.string().trim().max(500).optional().default(''),
  studyGoalMinutesPerWeek: z.number().int().min(15).max(5000),
});

export const courseInputSchema = z.object({
  subjectId: idSchema,
  title: z.string().trim().min(3, 'Course title must be at least 3 characters').max(160),
  description: z.string().trim().min(10, 'Description must be at least 10 characters').max(1200),
  educationLevel: z.enum(['primary', 'secondary', 'advanced']),
  gradeBand: z.string().trim().max(64).optional().default('All Grades'),
  estimatedMinutes: z.number().int().min(5).max(10000),
  status: z.enum(['draft', 'published', 'archived']),
});

export const lessonInputSchema = z.object({
  courseId: idSchema,
  unitTitle: z.string().trim().min(2, 'Unit title is required').max(140),
  title: z.string().trim().min(2, 'Lesson title is required').max(160),
  summary: z.string().trim().max(600).optional().default(''),
  estimatedMinutes: z.number().int().min(1).max(600),
  order: z.number().int().min(0).max(500),
  status: z.enum(['draft', 'published', 'archived']),
});

export const classroomInputSchema = z.object({
  name: z.string().trim().min(2, 'Class name is required').max(140),
  subjectId: idSchema,
});

export const assignmentInputSchema = z.object({
  classId: idSchema,
  courseId: idSchema,
  title: z.string().trim().min(3, 'Assignment title is required').max(160),
  instructions: z.string().trim().max(2000).optional().default(''),
  dueAt: z.string().trim().max(64),
  maxPoints: z.number().int().min(1).max(1000),
  status: z.enum(['draft', 'published', 'closed']),
});

export const submissionInputSchema = z.object({
  content: z.string().trim().min(5, 'Submission response must be at least 5 characters').max(5000),
  attachmentName: z.string().trim().max(200).optional(),
});

export const gradeSubmissionSchema = z.object({
  score: z.number().min(0).max(1000),
  feedback: z.string().trim().min(1, 'Feedback is required').max(2000),
});

export const noteInputSchema = z.object({
  content: z.string().max(4000, 'Notes cannot exceed 4,000 characters'),
  bookmarked: z.boolean(),
});

export const announcementInputSchema = z.object({
  title: z.string().trim().min(3).max(160),
  body: z.string().trim().min(5).max(1500),
  audience: z.enum(['all', 'students', 'teachers', 'parents']),
});

export const subjectInputSchema = z.object({
  name: z.string().trim().min(2).max(100),
  description: z.string().trim().max(500).optional().default(''),
  educationLevel: z.enum(['primary', 'secondary', 'advanced']),
});

export function sanitizeId(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80) || `item-${Date.now()}`;
}

export function isSafeHttpUrl(url: string): boolean {
  if (!url) return false;
  if (url.startsWith('/src/assets/')) return true;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}
