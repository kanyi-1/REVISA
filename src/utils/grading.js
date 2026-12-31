import { HttpError } from './httpError.js';

export const gradeSnapshot = (questionSnapshot, submittedAnswers, { allowIncomplete = false } = {}) => {
  if (!Array.isArray(questionSnapshot) || questionSnapshot.length === 0 || !Array.isArray(submittedAnswers)) {
    throw new HttpError(400, 'Attempt data is invalid.');
  }
  const answerMap = new Map(submittedAnswers.map((answer) => [String(answer.questionId), answer.selectedIndex]));
  if (answerMap.size !== submittedAnswers.length || (!allowIncomplete && (submittedAnswers.length !== questionSnapshot.length || questionSnapshot.some((question) => !answerMap.has(String(question.questionId))))) || (allowIncomplete && submittedAnswers.some((answer) => !questionSnapshot.some((question) => String(question.questionId) === String(answer.questionId))))) {
    throw new HttpError(400, 'Answer every question before submitting.');
  }
  const answers = questionSnapshot.map((question) => ({
    questionId: question.questionId,
    selectedIndex: answerMap.has(String(question.questionId)) ? answerMap.get(String(question.questionId)) : -1,
    correct: answerMap.has(String(question.questionId)) && answerMap.get(String(question.questionId)) === question.correctIndex
  }));
  const score = answers.filter((answer) => answer.correct).length;
  return { answers, score, total: questionSnapshot.length, percentage: Math.round((score / questionSnapshot.length) * 100) };
};
