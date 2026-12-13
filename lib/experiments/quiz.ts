import type {
  ExperimentQuizDifficulty,
  ExperimentQuizQuestion,
} from "./types";

export type QuizDifficultyFilter = ExperimentQuizDifficulty | "All levels";

export function filterExperimentQuizQuestions(
  questions: readonly ExperimentQuizQuestion[],
  difficulty: QuizDifficultyFilter,
): readonly ExperimentQuizQuestion[] {
  return difficulty === "All levels"
    ? questions
    : questions.filter((question) => question.difficulty === difficulty);
}

export function selectExperimentQuizQuestions(
  questions: readonly ExperimentQuizQuestion[],
  count: number,
  random: () => number = Math.random,
): readonly ExperimentQuizQuestion[] {
  const wanted = Math.max(0, Math.min(Math.floor(count), questions.length));
  const shuffled = [...questions];

  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(random() * (index + 1));
    const held = shuffled[index];
    shuffled[index] = shuffled[swap];
    shuffled[swap] = held;
  }

  return shuffled.slice(0, wanted);
}

export function isExperimentQuizAnswerCorrect(
  question: ExperimentQuizQuestion,
  selectedOptionId: string,
): boolean {
  return question.options.some((option) => option.id === selectedOptionId) &&
    selectedOptionId === question.correctOptionId;
}

export function validateExperimentQuizQuestion(
  question: ExperimentQuizQuestion,
): boolean {
  const optionIds = question.options.map((option) => option.id);
  return (
    question.id.length > 0 &&
    question.question.trim().length > 0 &&
    question.topic.trim().length > 0 &&
    question.explanation.trim().length > 0 &&
    optionIds.length >= 2 &&
    new Set(optionIds).size === optionIds.length &&
    optionIds.includes(question.correctOptionId)
  );
}
