import { beforeEach, describe, expect, it } from 'vitest';
import { localDevDataProvider } from '../../src/services/data/dataProvider';

describe('Local Development Data Provider Persistence', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('persists enrollments and recalculates course completion progress accurately', async () => {
    const userId = 'student-test-1';
    const courseId = 'course-functions-calculus';

    const initial = await localDevDataProvider.enrollInCourse(userId, courseId, 'lesson-calc-1');
    expect(initial.progressPercent).toBe(0);

    const updated = await localDevDataProvider.updateLessonProgress({
      userId,
      courseId,
      lessonId: 'lesson-calc-1',
      sectionIndex: 3,
      markCompleted: true,
      totalLessons: 2,
    });
    expect(updated.completedLessonIds).toContain('lesson-calc-1');
    expect(updated.progressPercent).toBe(50);

    const enrollments = await localDevDataProvider.listEnrollments(userId);
    expect(enrollments).toHaveLength(1);
    expect(enrollments[0].progressPercent).toBe(50);
  });

  it('persists lesson notes, bookmarks, and assignment grading workflow', async () => {
    const savedNote = await localDevDataProvider.saveLessonNote({
      id: 'student-1_lesson-calc-1',
      userId: 'student-1',
      courseId: 'course-functions-calculus',
      lessonId: 'lesson-calc-1',
      content: 'Vertex formula x = -b / 2a',
      bookmarked: true,
    });
    expect(savedNote.bookmarked).toBe(true);

    const bookmarked = await localDevDataProvider.listBookmarkedNotes('student-1');
    expect(bookmarked).toHaveLength(1);

    const classroom = await localDevDataProvider.createClassroom({
      id: 'class-phys-1',
      name: 'Physics AP Block A',
      teacherId: 'teacher-1',
      teacherName: 'Prof. Patel',
      subjectId: 'subj-physics',
      joinCode: 'PHYS101',
    });
    expect(classroom.joinCode).toBe('PHYS101');

    await localDevDataProvider.saveAssignment(
      {
        id: 'assign-1',
        classId: classroom.id,
        courseId: 'course-physics-kinematics',
        teacherId: 'teacher-1',
        title: 'Range Angle Lab',
        instructions: 'Determine optimal angle at v=24 m/s.',
        dueAt: '2026-05-01',
        maxPoints: 100,
        status: 'published',
      },
      true,
    );

    const submission = await localDevDataProvider.submitAssignment({
      id: 'sub-1',
      assignmentId: 'assign-1',
      teacherId: 'teacher-1',
      studentId: 'student-1',
      studentName: 'Alex Rivera',
      content: 'Peak range occurs at 45 degrees yielding 58.7m.',
    });
    expect(submission.status).toBe('submitted');

    await localDevDataProvider.gradeSubmission({
      assignmentId: 'assign-1',
      submissionId: 'sub-1',
      score: 96,
      feedback: 'Exact kinematic verification.',
    });

    const gradedList = await localDevDataProvider.listSubmissions('assign-1', 'student-1');
    expect(gradedList[0].status).toBe('graded');
    expect(gradedList[0].score).toBe(96);
  });

  it('tracks verified guardian link request and student approval', async () => {
    const link = await localDevDataProvider.requestGuardianLink('parent-1', 'student-1', 'Alex Rivera');
    expect(link.status).toBe('pending');

    await localDevDataProvider.updateGuardianLinkStatus(link.id, 'approved');
    const links = await localDevDataProvider.listGuardianLinks('parent-1', 'parent');
    expect(links[0].status).toBe('approved');
  });
});
