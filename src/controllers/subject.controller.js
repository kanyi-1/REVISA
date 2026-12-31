import { Subject } from '../models/subject.model.js';
import { Quiz } from '../models/quiz.model.js';
import { HttpError, asyncHandler } from '../utils/httpError.js';
import { pagination, requireObject, safeId, stringField } from '../utils/validation.js';
import { sendSuccess } from '../utils/responses.js';

export const listSubjects = asyncHandler(async (req, res) => {
  const { skip, limit, page } = pagination(req.query);
  const filter = { active: true };
  if (typeof req.query.search === 'string' && req.query.search.trim()) filter.name = { $regex: req.query.search.trim().slice(0, 80).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' };
  const [items, total] = await Promise.all([Subject.find(filter).sort({ name: 1 }).skip(skip).limit(limit), Subject.countDocuments(filter)]);
  return sendSuccess(res, { items, page, limit, total });
});

export const getSubject = asyncHandler(async (req, res) => {
  const subject = await Subject.findOne({ _id: safeId(req.params.id), active: true });
  if (!subject) throw new HttpError(404, 'Subject not found.');
  return sendSuccess(res, subject);
});

export const listAdminSubjects = asyncHandler(async (req, res) => {
  const { skip, limit, page } = pagination(req.query);
  const [items, total] = await Promise.all([Subject.find().sort({ name: 1 }).skip(skip).limit(limit), Subject.countDocuments()]);
  return sendSuccess(res, { items, page, limit, total });
});

export const getAdminSubject = asyncHandler(async (req, res) => {
  const subject = await Subject.findById(safeId(req.params.id));
  if (!subject) throw new HttpError(404, 'Subject not found.');
  return sendSuccess(res, subject);
});

export const createSubject = asyncHandler(async (req, res) => {
  const body = requireObject(req.body);
  if (body.active !== undefined && typeof body.active !== 'boolean') throw new HttpError(400, 'active must be true or false.');
  const subject = await Subject.create({
    name: stringField(body.name, 'Name', { min: 2, max: 80 }),
    description: body.description === undefined ? '' : stringField(body.description, 'Description', { min: 0, max: 500 }),
    active: body.active ?? true
  });
  return sendSuccess(res, subject, 'Subject created.', 201);
});

export const updateSubject = asyncHandler(async (req, res) => {
  const body = requireObject(req.body);
  const update = {};
  if (body.name !== undefined) update.name = stringField(body.name, 'Name', { min: 2, max: 80 });
  if (body.description !== undefined) update.description = stringField(body.description, 'Description', { min: 0, max: 500 });
  if (body.active !== undefined) {
    if (typeof body.active !== 'boolean') throw new HttpError(400, 'active must be true or false.');
    update.active = body.active;
  }
  if (!Object.keys(update).length) throw new HttpError(400, 'Provide at least one field to update.');
  const subject = await Subject.findByIdAndUpdate(safeId(req.params.id), update, { returnDocument: 'after', runValidators: true });
  if (!subject) throw new HttpError(404, 'Subject not found.');
  return sendSuccess(res, subject, 'Subject updated.');
});

export const deleteSubject = asyncHandler(async (req, res) => {
  const id = safeId(req.params.id);
  const subject = await Subject.findById(id);
  if (!subject) throw new HttpError(404, 'Subject not found.');
  if (await Quiz.exists({ subject: id })) throw new HttpError(409, 'This subject has quizzes. Archive it instead to preserve quiz history.');
  await subject.deleteOne();
  return sendSuccess(res, null, 'Subject deleted.');
});
