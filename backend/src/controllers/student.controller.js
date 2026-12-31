import bcrypt from 'bcryptjs';
import { Buffer } from 'node:buffer';
import { Attempt } from '../models/attempt.model.js';
import { User } from '../models/user.model.js';
import { HttpError, asyncHandler } from '../utils/httpError.js';
import { emailField, pagination, requireObject, safeId, stringField } from '../utils/validation.js';
import { sendSuccess } from '../utils/responses.js';

export const listStudents = asyncHandler(async (req, res) => {
  const { skip, limit, page } = pagination(req.query);
  const filter = { role: 'student' };
  if (req.query.active !== undefined) {
    if (!['true', 'false'].includes(String(req.query.active))) throw new HttpError(400, 'active must be true or false.');
    filter.active = String(req.query.active) === 'true';
  }
  if (typeof req.query.search === 'string' && req.query.search.trim()) {
    const search = req.query.search.trim().slice(0, 80).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    filter.$or = [{ name: { $regex: search, $options: 'i' } }, { email: { $regex: search, $options: 'i' } }];
  }
  const [users, total] = await Promise.all([
    User.find(filter).select('name email active createdAt').sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    User.countDocuments(filter)
  ]);
  const activity = await Attempt.aggregate([
    { $match: { student: { $in: users.map((user) => user._id) } } },
    { $group: { _id: '$student', attempts: { $sum: 1 }, lastActivity: { $max: '$updatedAt' } } }
  ]);
  const activityByStudent = new Map(activity.map((item) => [String(item._id), item]));
  const items = users.map((user) => {
    const stats = activityByStudent.get(String(user._id));
    return {
      id: String(user._id),
      name: user.name,
      email: user.email,
      active: user.active,
      createdAt: user.createdAt,
      attempts: stats?.attempts ?? 0,
      lastActivity: stats?.lastActivity ?? null
    };
  });
  return sendSuccess(res, { items, page, limit, total });
});

export const createStudent = asyncHandler(async (req, res) => {
  const body = requireObject(req.body);
  const name = stringField(body.name, 'Name', { min: 2, max: 80 });
  const email = emailField(body.email);
  if (typeof body.password !== 'string' || body.password.length < 10 || Buffer.byteLength(body.password, 'utf8') > 72) {
    throw new HttpError(400, 'Password must be 10-72 characters.');
  }
  if (Object.hasOwn(body, 'role') || Object.hasOwn(body, 'active')) throw new HttpError(400, 'Role and account status cannot be set here.');
  const passwordHash = await bcrypt.hash(body.password, 12);
  const user = await User.create({ name, email, passwordHash, role: 'student' });
  return sendSuccess(res, { id: String(user._id), name: user.name, email: user.email, active: user.active }, 'Student account created.', 201);
});

export const updateStudent = asyncHandler(async (req, res) => {
  const body = requireObject(req.body);
  if (typeof body.active !== 'boolean') throw new HttpError(400, 'active must be true or false.');
  const student = await User.findOneAndUpdate(
    { _id: safeId(req.params.id, 'student id'), role: 'student' },
    { active: body.active },
    { returnDocument: 'after', runValidators: true }
  ).select('name email active createdAt');
  if (!student) throw new HttpError(404, 'Student not found.');
  return sendSuccess(res, student, 'Student account updated.');
});
