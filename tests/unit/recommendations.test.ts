import { describe, expect, it } from 'vitest';
import { generatePersonalizedRecommendations } from '../../src/services/recommendations/recommendationEngine';
import { SAMPLE_ASSESSMENTS, SAMPLE_COURSES, SAMPLE_LESSONS } from '../../src/services/data/curriculumCatalog';
import type { Lesson } from '../../src/types/domain';

describe('Rule-Based Personalized Recommendation Engine', () => {
  const lessonsByCourse: Record<string, Lesson[]> = {};
  for (const lesson of SAMPLE_LESSONS) {
    lessonsByCourse[lesson.courseId] = [...(lessonsByCourse[lesson.courseId] ?? []), lesson];
  }

  it('prioritizes continuing in-progress courses and reviewing low-scoring assessments', () => {
    const recs = generatePersonalizedRecommendations({
      courses: SAMPLE_COURSES,
      lessonsByCourse,
      enrollments: [
        {
          id: 'e1',
          userId: 'u1',
          courseId: 'course-functions-calculus',
          progressPercent: 50,
          completedLessonIds: ['lesson-calc-1'],
          lastLessonId: 'lesson-calc-2',
          enrolledAt: '2026-01-01T00:00:00.000Z',
          updatedAt: '2026-01-02T00:00:00.000Z',
        },
      ],
      attempts: [
        {
          id: 'att-low',
          userId: 'u1',
          assessmentId: 'assess-physics-1',
          courseId: 'course-classical-mechanics',
          scorePercent: 55,
          earnedPoints: 22,
          totalPoints: 40,
          status: 'submitted',
          submittedAt: '2026-01-02T00:00:00.000Z',
        },
      ],
      assessments: SAMPLE_ASSESSMENTS,
      studyGoalMinutesPerWeek: 180,
    });

    expect(recs[0].kind).toBe('continue');
    expect(recs[0].courseId).toBe('course-functions-calculus');
    expect(recs.some((r) => r.kind === 'review' && r.courseId === 'course-classical-mechanics')).toBe(true);
  });

  it('suggests advanced stretch courses when student achieves >= 85% accuracy', () => {
    const recs = generatePersonalizedRecommendations({
      courses: SAMPLE_COURSES,
      lessonsByCourse,
      enrollments: [],
      attempts: [
        {
          id: 'att-high',
          userId: 'u1',
          assessmentId: 'assess-calc-1',
          courseId: 'course-functions-calculus',
          scorePercent: 95,
          earnedPoints: 38,
          totalPoints: 40,
          status: 'submitted',
          submittedAt: '2026-01-02T00:00:00.000Z',
        },
      ],
      assessments: SAMPLE_ASSESSMENTS,
      studyGoalMinutesPerWeek: 180,
    });

    expect(recs.some((r) => r.kind === 'challenge')).toBe(true);
  });
});
