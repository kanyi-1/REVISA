import { Subject } from '../models/subject.model.js';
import { Tutorial } from '../models/tutorial.model.js';
import { HttpError, asyncHandler } from '../utils/httpError.js';
import { pagination, requireObject, safeId, stringField, videoUrl } from '../utils/validation.js';
import { sendSuccess } from '../utils/responses.js';

const videoIdFromUrl = (value) => {
  const normalized = videoUrl(value);
  let url;
  try { url = new URL(normalized); }
  catch { throw new HttpError(400, 'Enter a valid YouTube video URL.'); }
  let id = '';
  if (url.hostname === 'youtu.be') id = url.pathname.split('/').filter(Boolean)[0] ?? '';
  else if (url.pathname === '/watch') id = url.searchParams.get('v') ?? '';
  else {
    const match = url.pathname.match(/^\/(?:embed|shorts|live)\/([^/]+)\/?$/);
    id = match?.[1] ?? '';
  }
  if (!/^[\w-]{11}$/.test(id)) throw new HttpError(400, 'Enter a supported YouTube watch, short, live, or embed URL.');
  return { url: normalized, videoId: id };
};

const tutorialFields = async (body, { partial = false } = {}) => {
  requireObject(body);
  const update = {};
  if (Object.hasOwn(body, 'subject')) {
    update.subject = safeId(body.subject, 'subject id');
    if (!await Subject.exists({ _id: update.subject })) throw new HttpError(400, 'Selected subject does not exist.');
  }
  if (Object.hasOwn(body, 'title')) update.title = stringField(body.title, 'Title', { min: 2, max: 120 });
  if (Object.hasOwn(body, 'url')) Object.assign(update, videoIdFromUrl(body.url));
  if (Object.hasOwn(body, 'topic')) update.topic = stringField(body.topic, 'Topic', { min: 2, max: 120 });
  if (Object.hasOwn(body, 'description')) update.description = stringField(body.description, 'Description', { min: 0, max: 500 });
  if (Object.hasOwn(body, 'active')) {
    if (typeof body.active !== 'boolean') throw new HttpError(400, 'active must be true or false.');
    update.active = body.active;
  }
  if (partial && Object.keys(update).length === 0) throw new HttpError(400, 'Provide at least one field to update.');
  if (!partial && (!update.subject || !update.title || !update.url || !update.topic)) {
    throw new HttpError(400, 'subject, title, url and topic are required.');
  }
  return update;
};

export const listTutorials = asyncHandler(async (req, res) => {
  const { skip, limit, page } = pagination(req.query);
  const filter = { active: true };
  if (req.query.subject) {
    filter.subject = safeId(String(req.query.subject), 'subject id');
    if (!await Subject.exists({ _id: filter.subject, active: true })) throw new HttpError(404, 'Subject not found.');
  } else filter.subject = { $in: await Subject.find({ active: true }).distinct('_id') };
  const [items, total] = await Promise.all([
    Tutorial.find(filter).sort({ updatedAt: -1 }).skip(skip).limit(limit).populate('subject', 'name'),
    Tutorial.countDocuments(filter)
  ]);
  return sendSuccess(res, { items, page, limit, total });
});

export const listAdminTutorials = asyncHandler(async (req, res) => {
  const { skip, limit, page } = pagination(req.query);
  const [items, total] = await Promise.all([
    Tutorial.find().sort({ updatedAt: -1 }).skip(skip).limit(limit).populate('subject', 'name'),
    Tutorial.countDocuments()
  ]);
  return sendSuccess(res, { items, page, limit, total });
});

export const createTutorial = asyncHandler(async (req, res) => {
  const tutorial = await Tutorial.create(await tutorialFields(req.body));
  return sendSuccess(res, tutorial, 'Tutorial created.', 201);
});

export const updateTutorial = asyncHandler(async (req, res) => {
  const tutorial = await Tutorial.findByIdAndUpdate(
    safeId(req.params.id),
    await tutorialFields(req.body, { partial: true }),
    { returnDocument: 'after', runValidators: true }
  ).populate('subject', 'name');
  if (!tutorial) throw new HttpError(404, 'Tutorial not found.');
  return sendSuccess(res, tutorial, 'Tutorial updated.');
});

export const deleteTutorial = asyncHandler(async (req, res) => {
  const tutorial = await Tutorial.findByIdAndDelete(safeId(req.params.id));
  if (!tutorial) throw new HttpError(404, 'Tutorial not found.');
  return sendSuccess(res, null, 'Tutorial deleted.');
});
