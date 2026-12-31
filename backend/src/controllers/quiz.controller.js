import { Quiz } from '../models/quiz.model.js';
import { Subject } from '../models/subject.model.js';
import { VideoLink } from '../models/videoLink.model.js';
import { Attempt } from '../models/attempt.model.js';
import { HttpError, asyncHandler } from '../utils/httpError.js';
import { pagination, requireObject, safeId, stringField, videoUrl } from '../utils/validation.js';
import { quizView, sendSuccess } from '../utils/responses.js';

const parseBoolean = (value, label) => {
  if (typeof value !== 'boolean') throw new HttpError(400, `${label} must be true or false.`);
  return value;
};

const parseQuestions = (questions) => {
  if (!Array.isArray(questions) || questions.length < 1 || questions.length > 50) throw new HttpError(400, 'A quiz must have 1-50 questions.');
  return questions.map((question, index) => {
    requireObject(question, `Question ${index + 1}`);
    if (!Array.isArray(question.options) || question.options.length < 2 || question.options.length > 6) throw new HttpError(400, `Question ${index + 1} needs 2-6 options.`);
    const options = question.options.map((option, optionIndex) => stringField(option, `Question ${index + 1} option ${optionIndex + 1}`, { min: 1, max: 200 }));
    const correctIndex = question.correctIndex;
    if (!Number.isInteger(correctIndex) || correctIndex < 0 || correctIndex >= options.length) throw new HttpError(400, `Question ${index + 1} has an invalid correctIndex.`);
    return {
      ...(question._id ? { _id: safeId(String(question._id), 'question id') } : {}),
      prompt: stringField(question.prompt, `Question ${index + 1}`, { min: 3, max: 500 }),
      options,
      correctIndex
    };
  });
};

const quizFields = async (body, { partial = false } = {}) => {
  requireObject(body);
  const result = {};
  const has = (field) => Object.hasOwn(body, field);
  if (has('subject')) {
    result.subject = safeId(body.subject, 'subject id');
    if (!await Subject.exists({ _id: result.subject })) throw new HttpError(400, 'Selected subject does not exist.');
  }
  for (const field of ['title', 'topic']) if (has(field)) result[field] = stringField(body[field], field, { min: 2, max: 120 });
  if (has('description')) result.description = stringField(body.description, 'Description', { min: 0, max: 500 });
  if (has('timeLimitMinutes')) {
    if (body.timeLimitMinutes === null) result.timeLimitMinutes = null;
    else {
      const minutes = body.timeLimitMinutes;
      if (!Number.isInteger(minutes) || minutes < 1 || minutes > 180) throw new HttpError(400, 'timeLimitMinutes must be between 1 and 180.');
      result.timeLimitMinutes = minutes;
    }
  }
  if (has('questions')) result.questions = parseQuestions(body.questions);
  if (has('published')) result.published = parseBoolean(body.published, 'published');
  if (has('maxAttempts')) {
    const maxAttempts = body.maxAttempts;
    if (!Number.isInteger(maxAttempts) || maxAttempts < 1 || maxAttempts > 20) throw new HttpError(400, 'maxAttempts must be between 1 and 20.');
    result.maxAttempts = maxAttempts;
  }
  if (!partial && (!result.subject || !result.title || !result.topic || !result.questions)) throw new HttpError(400, 'subject, title, topic and questions are required.');
  if (partial && Object.keys(result).length === 0) throw new HttpError(400, 'Provide at least one field to update.');
  return result;
};

const publicFilter = (req) => ({ published: true, ...(req.query.subject ? { subject: safeId(String(req.query.subject), 'subject id') } : {}) });

export const listQuizzes = asyncHandler(async (req, res) => {
  const { skip, limit, page } = pagination(req.query);
  const filter = publicFilter(req);
  if (filter.subject) {
    if (!await Subject.exists({ _id: filter.subject, active: true })) throw new HttpError(404, 'Subject not found.');
  } else filter.subject = { $in: await Subject.find({ active: true }).distinct('_id') };
  const [items, total] = await Promise.all([Quiz.find(filter).select('-questions.correctIndex').sort({ topic: 1, title: 1 }).skip(skip).limit(limit), Quiz.countDocuments(filter)]);
  return sendSuccess(res, { items, page, limit, total });
});

export const getQuiz = asyncHandler(async (req, res) => {
  const quiz = await Quiz.findOne({ _id: safeId(req.params.id), published: true }).select('-questions.correctIndex');
  if (!quiz) throw new HttpError(404, 'Quiz not found.');
  if (!await Subject.exists({ _id: quiz.subject, active: true })) throw new HttpError(404, 'Quiz not found.');
  return sendSuccess(res, quiz);
});

export const listAdminQuizzes = asyncHandler(async (req, res) => {
  const { skip, limit, page } = pagination(req.query);
  const filter = req.query.subject ? { subject: safeId(String(req.query.subject), 'subject id') } : {};
  const [items, total] = await Promise.all([Quiz.find(filter).sort({ updatedAt: -1 }).skip(skip).limit(limit), Quiz.countDocuments(filter)]);
  return sendSuccess(res, { items, page, limit, total });
});

export const getAdminQuiz = asyncHandler(async (req, res) => {
  const quiz = await Quiz.findById(safeId(req.params.id));
  if (!quiz) throw new HttpError(404, 'Quiz not found.');
  return sendSuccess(res, quizView(quiz, { revealAnswers: true }));
});

export const createQuiz = asyncHandler(async (req, res) => {
  const quiz = await Quiz.create(await quizFields(req.body));
  return sendSuccess(res, quizView(quiz, { revealAnswers: true }), 'Quiz created.', 201);
});

export const updateQuiz = asyncHandler(async (req, res) => {
  const update = await quizFields(req.body, { partial: true });
  const quiz = await Quiz.findByIdAndUpdate(safeId(req.params.id), update, { returnDocument: 'after', runValidators: true });
  if (!quiz) throw new HttpError(404, 'Quiz not found.');
  return sendSuccess(res, quizView(quiz, { revealAnswers: true }), 'Quiz updated.');
});

export const deleteQuiz = asyncHandler(async (req, res) => {
  const id = safeId(req.params.id);
  const quiz = await Quiz.findById(id);
  if (!quiz) throw new HttpError(404, 'Quiz not found.');
  if (await Attempt.exists({ quiz: id })) {
    quiz.published = false;
    await quiz.save();
    return sendSuccess(res, { id, published: false }, 'Quiz unpublished to preserve existing attempts.');
  }
  await Promise.all([quiz.deleteOne(), VideoLink.deleteOne({ quiz: id })]);
  return sendSuccess(res, null, 'Quiz deleted.');
});

export const listVideoLinks = asyncHandler(async (req, res) => {
  const quizId = safeId(String(req.query.quiz ?? ''), 'quiz id');
  const quiz = await Quiz.findOne({ _id: quizId, published: true }).select('_id');
  if (!quiz) throw new HttpError(404, 'Quiz not found.');
  const quizSubject = await Quiz.findById(quizId).select('subject');
  if (!await Subject.exists({ _id: quizSubject.subject, active: true })) throw new HttpError(404, 'Quiz not found.');
  const link = await VideoLink.findOne({ quiz: quizId, published: true });
  return sendSuccess(res, link);
});

export const listAdminVideoLinks = asyncHandler(async (req, res) => {
  const { skip, limit, page } = pagination(req.query);
  const [items, total] = await Promise.all([VideoLink.find().sort({ updatedAt: -1 }).skip(skip).limit(limit).populate('quiz', 'title topic'), VideoLink.countDocuments()]);
  return sendSuccess(res, { items, page, limit, total });
});

export const createVideoLink = asyncHandler(async (req, res) => {
  const body = requireObject(req.body);
  const quizId = safeId(body.quiz, 'quiz id');
  if (!await Quiz.exists({ _id: quizId })) throw new HttpError(400, 'Selected quiz does not exist.');
  if (body.published !== undefined) parseBoolean(body.published, 'published');
  const link = await VideoLink.create({ quiz: quizId, title: stringField(body.title, 'Title', { min: 2, max: 120 }), url: videoUrl(body.url), ...(body.published === undefined ? {} : { published: body.published }) });
  return sendSuccess(res, link, 'Video link created.', 201);
});

export const updateVideoLink = asyncHandler(async (req, res) => {
  const body = requireObject(req.body);
  const update = {};
  if (body.quiz !== undefined) {
    const quizId = safeId(body.quiz, 'quiz id');
    if (!await Quiz.exists({ _id: quizId })) throw new HttpError(400, 'Selected quiz does not exist.');
    update.quiz = quizId;
  }
  if (body.title !== undefined) update.title = stringField(body.title, 'Title', { min: 2, max: 120 });
  if (body.url !== undefined) {
    update.url = videoUrl(body.url);
  }
  if (body.published !== undefined) update.published = parseBoolean(body.published, 'published');
  if (!Object.keys(update).length) throw new HttpError(400, 'Provide at least one field to update.');
  const link = await VideoLink.findByIdAndUpdate(safeId(req.params.id), update, { returnDocument: 'after', runValidators: true });
  if (!link) throw new HttpError(404, 'Video link not found.');
  return sendSuccess(res, link, 'Video link updated.');
});

export const deleteVideoLink = asyncHandler(async (req, res) => {
  const link = await VideoLink.findByIdAndDelete(safeId(req.params.id));
  if (!link) throw new HttpError(404, 'Video link not found.');
  return sendSuccess(res, null, 'Video link deleted.');
});
