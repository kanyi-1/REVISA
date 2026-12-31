import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { randomUUID } from 'node:crypto';
import { Buffer } from 'node:buffer';
import { User } from '../models/user.model.js';
import { RevokedToken } from '../models/revokedToken.model.js';
import { HttpError, asyncHandler } from '../utils/httpError.js';
import { emailField, requireObject, stringField } from '../utils/validation.js';
import { sendSuccess, userView } from '../utils/responses.js';

const issueToken = (user) => {
  const jti = randomUUID();
  const token = jwt.sign({ sub: String(user._id), jti }, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRES_IN ?? '2h' });
  const payload = jwt.decode(token);
  return { token, expiresAt: new Date(payload.exp * 1000).toISOString() };
};

export const register = asyncHandler(async (req, res) => {
  const body = requireObject(req.body);
  const name = stringField(body.name, 'Name', { min: 2, max: 80 });
  const email = emailField(body.email);
  if (typeof body.password !== 'string' || body.password.length < 10 || Buffer.byteLength(body.password, 'utf8') > 72) {
    throw new HttpError(400, 'Password must be 10-72 characters.');
  }
  if (Object.hasOwn(body, 'role') || Object.hasOwn(body, 'active')) throw new HttpError(400, 'Role and account status cannot be set during registration.');
  const passwordHash = await bcrypt.hash(body.password, 12);
  const user = await User.create({ name, email, passwordHash, role: 'student' });
  const auth = issueToken(user);
  return sendSuccess(res, { user: userView(user), ...auth }, 'Account created.', 201);
});

export const login = asyncHandler(async (req, res) => {
  const body = requireObject(req.body);
  const email = emailField(body.email);
  if (typeof body.password !== 'string' || Buffer.byteLength(body.password, 'utf8') > 72) throw new HttpError(400, 'Email or password is incorrect.');
  const user = await User.findOne({ email }).select('+passwordHash');
  const passwordMatches = user ? await bcrypt.compare(body.password, user.passwordHash) : false;
  if (!passwordMatches || !user.active) throw new HttpError(401, 'Email or password is incorrect.');
  const auth = issueToken(user);
  return sendSuccess(res, { user: userView(user), ...auth }, 'Logged in.');
});

export const logout = asyncHandler(async (req, res) => {
  await RevokedToken.create({ jti: req.tokenPayload.jti, expiresAt: new Date(req.tokenPayload.exp * 1000) });
  return sendSuccess(res, null, 'Logged out.');
});

export const me = asyncHandler(async (req, res) => sendSuccess(res, { user: userView(req.user) }));
