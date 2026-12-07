import { describe, expect, it } from 'vitest';
import { gradeAssessment, gradeQuestion } from '../../src/features/assessments/scoring';
import type { Assessment, Question } from '../../src/types/domain';

describe('Assessment Scoring Engine', () => {
  const sampleQuestions: Question[] = [
    {
      id: 'q1',
      type: 'multiple-choice',
      prompt: 'Derivative of x^2 at x = 3?',
      points: 10,
      options: ['3', '6', '9'],
      correctIndices: [1],
      explanation: 'd/dx(x^2) = 2x = 6',
      topicTag: 'Derivatives',
    },
    {
      id: 'q2',
      type: 'multiple-select',
      prompt: 'Select prime numbers.',
      points: 10,
      options: ['2', '4', '5'],
      correctIndices: [0, 2],
      explanation: '2 and 5 are prime.',
      topicTag: 'Number Theory',
    },
    {
      id: 'q3',
      type: 'true-false',
      prompt: 'Kinetic energy scales with velocity squared.',
      points: 10,
      options: ['True', 'False'],
      correctIndices: [0],
      explanation: 'KE = 0.5mv^2',
      topicTag: 'Energy',
    },
    {
      id: 'q4',
      type: 'numerical',
      prompt: 'Approximate pi to 2 decimals.',
      points: 10,
      correctNumber: 3.14,
      tolerance: 0.02,
      explanation: 'pi is approx 3.14159',
      topicTag: 'Geometry',
    },
    {
      id: 'q5',
      type: 'fill-blank',
      prompt: 'Organelle producing ATP.',
      points: 10,
      correctText: 'Mitochondria',
      explanation: 'Mitochondria generate ATP.',
      topicTag: 'Cell Biology',
    },
    {
      id: 'q6',
      type: 'ordering',
      prompt: 'Order electron shells from innermost outward.',
      points: 10,
      correctOrder: ['n=1', 'n=2', 'n=3'],
      explanation: 'Shells fill outward.',
      topicTag: 'Atomic Structure',
    },
    {
      id: 'q7',
      type: 'short-answer',
      prompt: 'What force pulls a projectile downward?',
      points: 10,
      correctText: 'gravity',
      explanation: 'Gravity accelerates projectiles downward.',
      topicTag: 'Kinematics',
    },
  ];

  it('grades all 7 question types accurately for valid responses', () => {
    expect(gradeQuestion(sampleQuestions[0], { kind: 'indices', indices: [1] })).toBe(true);
    expect(gradeQuestion(sampleQuestions[1], { kind: 'indices', indices: [2, 0] })).toBe(true);
    expect(gradeQuestion(sampleQuestions[2], { kind: 'indices', indices: [0] })).toBe(true);
    expect(gradeQuestion(sampleQuestions[3], { kind: 'number', value: '3.15' })).toBe(true);
    expect(gradeQuestion(sampleQuestions[3], { kind: 'number', value: '3.50' })).toBe(false);
    expect(gradeQuestion(sampleQuestions[4], { kind: 'text', text: '  mitochondria ' })).toBe(true);
    expect(gradeQuestion(sampleQuestions[5], { kind: 'order', items: ['n=1', 'n=2', 'n=3'] })).toBe(true);
    expect(gradeQuestion(sampleQuestions[6], { kind: 'text', text: 'Earth gravity acts downward' })).toBe(true);
  });

  it('computes score percentage and identifies weak topic tags', () => {
    const assessment: Assessment = {
      id: 'assess-test',
      courseId: 'course-1',
      title: 'Diagnostic',
      kind: 'quiz',
      description: 'Test',
      retakesAllowed: true,
      questions: sampleQuestions.slice(0, 4),
    };

    const summary = gradeAssessment(assessment, {
      q1: { kind: 'indices', indices: [1] },
      q2: { kind: 'indices', indices: [0] }, // incomplete multiple-select -> incorrect
      q3: { kind: 'indices', indices: [0] },
      q4: { kind: 'number', value: '3.14' },
    });

    expect(summary.earnedPoints).toBe(30);
    expect(summary.totalPoints).toBe(40);
    expect(summary.scorePercent).toBe(75);
    expect(summary.topicsToReview).toEqual(['Number Theory']);
  });
});
