import type {
  Assessment,
  AssessmentAttempt,
  Course,
  Enrollment,
  Lesson,
  Recommendation,
} from '../../types/domain';

export interface RecommendationInput {
  courses: Course[];
  lessonsByCourse: Record<string, Lesson[]>;
  enrollments: Enrollment[];
  attempts: AssessmentAttempt[];
  assessments: Assessment[];
  studyGoalMinutesPerWeek: number;
}

/**
 * Transparent, deterministic rule-based personalized learning engine.
 * Operates completely offline/free without requiring any external AI API key.
 * Designed with clean boundaries so optional future AI adapters can enrich explanations
 * only when explicitly configured and authorized by the institution.
 */
export function generatePersonalizedRecommendations(input: RecommendationInput): Recommendation[] {
  const recs: Recommendation[] = [];
  const { courses, lessonsByCourse, enrollments, attempts } = input;

  // 1. Continue active in-progress courses
  for (const enrollment of enrollments) {
    const course = courses.find((c) => c.id === enrollment.courseId);
    if (!course) continue;
    const courseLessons = lessonsByCourse[course.id] || [];
    if (enrollment.progressPercent > 0 && enrollment.progressPercent < 100) {
      const nextLesson =
        courseLessons.find((l) => l.id === enrollment.lastLessonId && !enrollment.completedLessonIds.includes(l.id)) ||
        courseLessons.find((l) => !enrollment.completedLessonIds.includes(l.id));
      if (nextLesson) {
        recs.push({
          id: `rec-continue-${course.id}`,
          kind: 'continue',
          title: `Continue ${nextLesson.title}`,
          reason: `You are ${enrollment.progressPercent}% through ${course.title}. Picking up where you left off keeps momentum steady.`,
          courseId: course.id,
          lessonId: nextLesson.id,
          priority: 100,
        });
      }
    }
  }

  // 2. Review concepts where recent assessment scores fell below 75%
  const lowScoringAttempts = attempts.filter((a) => a.scorePercent < 75);
  for (const attempt of lowScoringAttempts.slice(0, 2)) {
    const course = courses.find((c) => c.id === attempt.courseId);
    if (!course) continue;
    const firstLesson = (lessonsByCourse[course.id] || [])[0];
    recs.push({
      id: `rec-review-${attempt.id}`,
      kind: 'review',
      title: `Revisit core concepts in ${course.title}`,
      reason: `Your recent checkpoint scored ${attempt.scorePercent}%. Reviewing the interactive visual model can solidify the underlying principles before another attempt.`,
      courseId: course.id,
      lessonId: firstLesson?.id,
      priority: 90,
    });
  }

  // 3. Challenge recommendation when student excels (>= 85%)
  const highScoringAttempts = attempts.filter((a) => a.scorePercent >= 85);
  if (highScoringAttempts.length > 0) {
    const unstartedAdvanced = courses.find(
      (c) =>
        c.educationLevel === 'advanced' &&
        !enrollments.some((e) => e.courseId === c.id),
    );
    if (unstartedAdvanced) {
      recs.push({
        id: `rec-challenge-${unstartedAdvanced.id}`,
        kind: 'challenge',
        title: `Stretch into ${unstartedAdvanced.title}`,
        reason: `Strong assessment accuracy (${highScoringAttempts[0].scorePercent}%) suggests you are ready for an advanced applied course.`,
        courseId: unstartedAdvanced.id,
        priority: 75,
      });
    }
  }

  // 4. Prerequisite / discovery recommendations for unenrolled foundational courses
  const unenrolled = courses.filter(
    (c) => c.status === 'published' && !enrollments.some((e) => e.courseId === c.id),
  );
  for (const course of unenrolled.slice(0, 2)) {
    recs.push({
      id: `rec-practice-${course.id}`,
      kind: 'practice',
      title: `Explore ${course.title}`,
      reason: `Includes interactive Visual Learning Studio simulations (${course.estimatedMinutes ?? 45} min estimated).`,
      courseId: course.id,
      priority: 60,
    });
  }

  return recs.sort((a, b) => b.priority - a.priority).slice(0, 4);
}
