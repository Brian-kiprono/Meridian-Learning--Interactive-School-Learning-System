import type { Assessment, Question } from '../../types/domain';

export type QuestionResponse =
  | { kind: 'indices'; indices: number[] }
  | { kind: 'number'; value: string }
  | { kind: 'text'; text: string }
  | { kind: 'order'; items: string[] };

export interface GradedQuestionResult {
  questionId: string;
  topicTag: string;
  correct: boolean;
  earnedPoints: number;
  maxPoints: number;
  explanation: string;
}

export interface GradedAssessmentSummary {
  earnedPoints: number;
  totalPoints: number;
  scorePercent: number;
  results: GradedQuestionResult[];
  topicsToReview: string[];
}

export function gradeQuestion(question: Question, response?: QuestionResponse): boolean {
  if (!response) return false;

  switch (question.type) {
    case 'multiple-choice':
    case 'true-false': {
      if (response.kind !== 'indices' || response.indices.length !== 1) return false;
      return (question.correctIndices ?? [])[0] === response.indices[0];
    }
    case 'multiple-select': {
      if (response.kind !== 'indices') return false;
      const expected = [...(question.correctIndices ?? [])].sort((a, b) => a - b);
      const actual = [...new Set(response.indices)].sort((a, b) => a - b);
      return expected.length === actual.length && expected.every((v, idx) => v === actual[idx]);
    }
    case 'numerical': {
      if (response.kind !== 'number') return false;
      const parsed = Number(response.value.trim());
      if (!Number.isFinite(parsed) || question.correctNumber === undefined) return false;
      const tol = question.tolerance ?? 0.01;
      return Math.abs(parsed - question.correctNumber) <= tol;
    }
    case 'fill-blank': {
      if (response.kind !== 'text' || !question.correctText) return false;
      return response.text.trim().toLowerCase() === question.correctText.trim().toLowerCase();
    }
    case 'short-answer': {
      if (response.kind !== 'text' || !question.correctText) return false;
      return response.text.trim().toLowerCase().includes(question.correctText.trim().toLowerCase());
    }
    case 'ordering': {
      if (response.kind !== 'order' || !question.correctOrder) return false;
      return (
        response.items.length === question.correctOrder.length &&
        question.correctOrder.every((item, idx) => response.items[idx] === item)
      );
    }
    default:
      return false;
  }
}

export function gradeAssessment(
  assessment: Assessment,
  responses: Record<string, QuestionResponse>,
): GradedAssessmentSummary {
  let earnedPoints = 0;
  let totalPoints = 0;
  const weakTopics = new Set<string>();

  const results: GradedQuestionResult[] = assessment.questions.map((q) => {
    totalPoints += q.points;
    const correct = gradeQuestion(q, responses[q.id]);
    const earned = correct ? q.points : 0;
    earnedPoints += earned;
    if (!correct) weakTopics.add(q.topicTag);
    return {
      questionId: q.id,
      topicTag: q.topicTag,
      correct,
      earnedPoints: earned,
      maxPoints: q.points,
      explanation: q.explanation,
    };
  });

  const scorePercent = totalPoints > 0 ? Math.round((earnedPoints / totalPoints) * 100) : 0;

  return {
    earnedPoints,
    totalPoints,
    scorePercent,
    results,
    topicsToReview: Array.from(weakTopics),
  };
}
