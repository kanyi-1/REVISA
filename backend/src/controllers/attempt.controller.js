import { Attempt } from '../models/attempt.model.js';
import { Quiz } from '../models/quiz.model.js';
import { Subject } from '../models/subject.model.js';
import { VideoLink } from '../models/videoLink.model.js';
import { HttpError, asyncHandler } from '../utils/httpError.js';
import { pagination, requireObject, safeId } from '../utils/validation.js';
import { sendSuccess } from '../utils/responses.js';
import { gradeSnapshot } from '../utils/grading.js';

const canTakeQuiz = async (quizId) => {
  const quiz = await Quiz.findOne({ _id: quizId, published: true });
  if (!quiz) throw new HttpError(404, 'Quiz not found.');
  if (!await Subject.exists({ _id: quiz.subject, active: true })) throw new HttpError(404, 'Quiz not found.');
  return quiz;
};

const normalizeAnswers = (items, questions) => {
  if (!Array.isArray(items)) throw new HttpError(400, 'answers must be an array.');
  const questionMap = new Map(questions.map((question) => [String(question.questionId), question]));
  const seen = new Set();
  return items.map((answer) => {
    requireObject(answer, 'Answer');
    const questionId = safeId(answer.questionId, 'question id');
    const question = questionMap.get(questionId);
    const selectedIndex = Number(answer.selectedIndex);
    if (!question || seen.has(questionId)) throw new HttpError(400, 'An answer refers to an unknown or repeated question.');
    if (!Number.isInteger(selectedIndex) || selectedIndex < 0 || selectedIndex >= question.options.length) throw new HttpError(400, 'An answer contains an invalid option.');
    seen.add(questionId);
    return { questionId, selectedIndex };
  });
};

const elapsedMs = (attempt) => Date.now() - new Date(attempt.startedAt).getTime();
const isExpired = (attempt, quiz) => (attempt.timeLimitMinutes ?? quiz.timeLimitMinutes) && elapsedMs(attempt) > (attempt.timeLimitMinutes ?? quiz.timeLimitMinutes) * 60 * 1000;
const ownAttempt = async (id, userId) => {
  const attempt = await Attempt.findById(safeId(id));
  if (!attempt) throw new HttpError(404, 'Attempt not found.');
  if (String(attempt.student) !== String(userId)) throw new HttpError(403, 'You cannot access another student’s attempt.');
  return attempt;
};

const attemptSummary = (attempt) => ({
  id: String(attempt._id),
  quiz: String(attempt.quiz),
  status: attempt.status,
  score: attempt.score,
  total: attempt.total,
  percentage: attempt.percentage,
  startedAt: attempt.startedAt,
  submittedAt: attempt.submittedAt ?? null,
  answers: attempt.answers
});

export const startAttempt = asyncHandler(async (req, res) => {
  const quizId = safeId(req.params.quizId, 'quiz id');
  const quiz = await canTakeQuiz(quizId);
  const active = await Attempt.findOne({ student: req.user._id, quiz: quizId, status: 'in_progress' });
  if (active) return sendSuccess(res, { ...attemptSummary(active), questions: active.questionSnapshot.map(({ questionId, prompt, options }) => ({ questionId, prompt, options })) }, 'Resumed quiz attempt.');
  const attemptCount = await Attempt.countDocuments({ student: req.user._id, quiz: quizId });
  if (attemptCount >= quiz.maxAttempts) throw new HttpError(409, 'You have used all attempts for this quiz.');
  const questionSnapshot = quiz.questions.map((question) => ({ questionId: question._id, prompt: question.prompt, options: question.options, correctIndex: question.correctIndex }));
  let attempt;
  try {
    attempt = await Attempt.create({ student: req.user._id, quiz: quizId, questionSnapshot, total: questionSnapshot.length, ...(quiz.timeLimitMinutes ? { timeLimitMinutes: quiz.timeLimitMinutes } : {}) });
  } catch (error) {
    if (error.code === 11000) attempt = await Attempt.findOne({ student: req.user._id, quiz: quizId, status: 'in_progress' });
    else throw error;
  }
  return sendSuccess(res, { ...attemptSummary(attempt), questions: attempt.questionSnapshot.map(({ questionId, prompt, options }) => ({ questionId, prompt, options })) }, 'Quiz started.', 201);
});

export const saveAnswers = asyncHandler(async (req, res) => {
  const attempt = await ownAttempt(req.params.id, req.user._id);
  if (attempt.status !== 'in_progress') throw new HttpError(409, 'This attempt has already been submitted.');
  const quiz = await Quiz.findById(attempt.quiz);
  if (!quiz) throw new HttpError(404, 'Quiz not found.');
  if (isExpired(attempt, quiz)) throw new HttpError(409, 'The time limit has passed. Submit the answers already saved.');
  const body = requireObject(req.body);
  const answers = normalizeAnswers(body.answers, attempt.questionSnapshot);
  attempt.answers = answers;
  await attempt.save();
  return sendSuccess(res, { id: String(attempt._id), savedAnswers: attempt.answers.length }, 'Answers saved.');
});

export const submitAttempt = asyncHandler(async (req, res) => {
  const attempt = await ownAttempt(req.params.id, req.user._id);
  if (attempt.status !== 'in_progress') throw new HttpError(409, 'This attempt has already been submitted.');
  const quiz = await Quiz.findById(attempt.quiz);
  if (!quiz) throw new HttpError(404, 'Quiz not found.');
  const body = req.body && Object.keys(req.body).length ? requireObject(req.body) : {};
  const timedOut = isExpired(attempt, quiz);
  if (body.answers !== undefined) {
    if (!timedOut) attempt.answers = normalizeAnswers(body.answers, attempt.questionSnapshot);
  }
  const grade = gradeSnapshot(attempt.questionSnapshot, attempt.answers, { allowIncomplete: Boolean(timedOut) });
  const answerMap = new Map(grade.answers.map((answer) => [String(answer.questionId), answer.selectedIndex]));
  const submitted = await Attempt.findOneAndUpdate({ _id: attempt._id, status: 'in_progress' }, {
    $set: { answers: grade.answers, score: grade.score, percentage: grade.percentage, status: 'submitted', submittedAt: new Date() }
  }, { returnDocument: 'after', runValidators: true });
  if (!submitted) throw new HttpError(409, 'This attempt has already been submitted.');
  attempt.status = submitted.status;
  attempt.answers = submitted.answers;
  attempt.score = submitted.score;
  attempt.percentage = submitted.percentage;
  attempt.submittedAt = submitted.submittedAt;
  const resultAnswers = attempt.questionSnapshot.map((question) => {
    const answer = answerMap.get(String(question.questionId));
    return { questionId: String(question.questionId), prompt: question.prompt, options: question.options, selectedIndex: answer === -1 ? null : answer, correctIndex: question.correctIndex, correct: answer === question.correctIndex };
  });
  return sendSuccess(res, { ...attemptSummary(attempt), answers: resultAnswers }, 'Quiz submitted successfully.');
});

export const getAttempt = asyncHandler(async (req, res) => {
  const attempt = await ownAttempt(req.params.id, req.user._id);
  const quiz = await Quiz.findById(attempt.quiz).select('title topic subject');
  if (!quiz) throw new HttpError(404, 'Quiz not found.');
  const videoLink = attempt.status === 'submitted' ? await VideoLink.findOne({ quiz: quiz._id, published: true }) : null;
  return sendSuccess(res, attempt.status === 'submitted'
    ? { ...attemptSummary(attempt), quiz, videoLink, answers: attempt.questionSnapshot.map((question) => {
      const answer = attempt.answers.find((item) => String(item.questionId) === String(question.questionId));
      return { questionId: String(question.questionId), prompt: question.prompt, options: question.options, selectedIndex: answer?.selectedIndex === -1 ? null : answer?.selectedIndex, correctIndex: question.correctIndex, correct: answer?.correct ?? false };
    }) }
    : { ...attemptSummary(attempt), quiz, questions: attempt.questionSnapshot.map(({ questionId, prompt, options }) => ({ questionId, prompt, options })) });
});

export const getAdminAttempt = asyncHandler(async (req, res) => {
  const attempt = await Attempt.findById(safeId(req.params.id)).populate('student', 'name email').populate('quiz', 'title topic subject');
  if (!attempt) throw new HttpError(404, 'Attempt not found.');
  const answerMap = new Map(attempt.answers.map((answer) => [String(answer.questionId), answer]));
  const answers = attempt.questionSnapshot.map((question) => {
    const answer = answerMap.get(String(question.questionId));
    return {
      questionId: String(question.questionId), prompt: question.prompt, options: question.options,
      selectedIndex: answer?.selectedIndex === -1 ? null : answer?.selectedIndex, correctIndex: question.correctIndex, correct: answer?.correct ?? false
    };
  });
  return sendSuccess(res, { ...attemptSummary(attempt), student: attempt.student, quiz: attempt.quiz, answers });
});

export const listMyAttempts = asyncHandler(async (req, res) => {
  const { skip, limit, page } = pagination(req.query);
  const filter = { student: req.user._id, ...(req.query.status ? { status: String(req.query.status) } : {}) };
  if (filter.status && !['submitted', 'in_progress'].includes(filter.status)) throw new HttpError(400, 'Invalid status filter.');
  const [items, total] = await Promise.all([Attempt.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).populate('quiz', 'title topic subject'), Attempt.countDocuments(filter)]);
  return sendSuccess(res, { items: items.map((item) => ({ ...attemptSummary(item), quiz: item.quiz })), page, limit, total });
});

export const listAdminAttempts = asyncHandler(async (req, res) => {
  const { skip, limit, page } = pagination(req.query);
  const filter = {};
  if (req.query.quiz) filter.quiz = safeId(String(req.query.quiz), 'quiz id');
  if (req.query.student) filter.student = safeId(String(req.query.student), 'student id');
  if (req.query.status) {
    if (!['submitted', 'in_progress'].includes(String(req.query.status))) throw new HttpError(400, 'Invalid status filter.');
    filter.status = String(req.query.status);
  }
  const [items, total, summaryResult] = await Promise.all([
    Attempt.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).populate('student', 'name email').populate('quiz', 'title topic subject'),
    Attempt.countDocuments(filter),
    Attempt.aggregate([
      { $match: filter },
      { $group: {
        _id: null,
        submitted: { $sum: { $cond: [{ $eq: ['$status', 'submitted'] }, 1, 0] } },
        averagePercentage: { $avg: { $cond: [{ $eq: ['$status', 'submitted'] }, '$percentage', null] } }
      } }
    ])
  ]);
  const summary = summaryResult[0] ?? { submitted: 0, averagePercentage: 0 };
  return sendSuccess(res, {
    items: items.map((item) => ({ ...attemptSummary(item), student: item.student, quiz: item.quiz })),
    page,
    limit,
    total,
    summary: { submitted: summary.submitted, averagePercentage: Math.round(summary.averagePercentage ?? 0) }
  });
});
