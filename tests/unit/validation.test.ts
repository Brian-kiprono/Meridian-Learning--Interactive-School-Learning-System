import { describe, expect, it } from 'vitest';
import {
  courseInputSchema,
  gradeSubmissionSchema,
  idSchema,
  isSafeHttpUrl,
  sanitizeId,
  submissionInputSchema,
} from '../../src/schemas/validation';

describe('Schema Validation & Input Sanitization', () => {
  it('accepts valid Firestore document identifiers and rejects path traversal or spaces', () => {
    expect(idSchema.safeParse('course_math-101').success).toBe(true);
    expect(idSchema.safeParse('bad id with spaces').success).toBe(false);
    expect(idSchema.safeParse('../etc/passwd').success).toBe(false);
  });

  it('validates course creation bounds aligned with Firestore rules', () => {
    const valid = courseInputSchema.safeParse({
      subjectId: 'subj-math',
      title: 'Linear Algebra Foundations',
      description: 'Vectors, eigenvalues, and matrix transformations with live graphs.',
      educationLevel: 'advanced',
      gradeBand: 'Grades 11-12',
      estimatedMinutes: 120,
      status: 'published',
    });
    expect(valid.success).toBe(true);

    const tooShort = courseInputSchema.safeParse({
      subjectId: 'subj-math',
      title: 'Hi',
      description: 'Short',
      educationLevel: 'primary',
      estimatedMinutes: 0,
      status: 'draft',
    });
    expect(tooShort.success).toBe(false);
  });

  it('enforces submission and grading bounds', () => {
    expect(submissionInputSchema.safeParse({ content: 'No' }).success).toBe(false);
    expect(submissionInputSchema.safeParse({ content: 'Derived v_x = 18 cos(45) = 12.73 m/s.' }).success).toBe(true);
    expect(gradeSubmissionSchema.safeParse({ score: 95, feedback: 'Clear kinematic derivation.' }).success).toBe(true);
    expect(gradeSubmissionSchema.safeParse({ score: -5, feedback: 'Invalid' }).success).toBe(false);
  });

  it('sanitizes identifiers and blocks unsafe URL protocols', () => {
    expect(sanitizeId('  Calculus II: Integrals!  ')).toBe('calculus-ii-integrals');
    expect(isSafeHttpUrl('https://meridian.example.org/lesson')).toBe(true);
    expect(isSafeHttpUrl('/src/assets/images/course_math_calculus_1796661341802.jpg')).toBe(true);
    expect(isSafeHttpUrl('javascript:alert(1)')).toBe(false);
    expect(isSafeHttpUrl('data:text/html,<script>alert(1)</script>')).toBe(false);
  });
});
