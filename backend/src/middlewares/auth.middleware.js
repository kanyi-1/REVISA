import jwt from 'jsonwebtoken';
import { User } from '../models/user.model.js';
import { RevokedToken } from '../models/revokedToken.model.js';
import { HttpError, asyncHandler } from '../utils/httpError.js';

export const requireAuth = asyncHandler(async (req, res, next) => {
  const header = req.get('authorization') ?? '';
  const [scheme, token] = header.split(' ');
  if (scheme !== 'Bearer' || !token) throw new HttpError(401, 'Please log in to continue.');
  let payload;
  try { payload = jwt.verify(token, process.env.JWT_SECRET); }
  catch { throw new HttpError(401, 'Your login has expired. Please log in again.'); }
  if (!payload.sub || !payload.jti) throw new HttpError(401, 'Invalid login token.');
  if (await RevokedToken.exists({ jti: payload.jti })) throw new HttpError(401, 'Your login has expired. Please log in again.');
  const user = await User.findById(payload.sub).select('name email role active');
  if (!user?.active) throw new HttpError(401, 'This account is not available.');
  req.user = user;
  req.tokenPayload = payload;
  next();
});

export const requireRole = (...roles) => (req, res, next) => {
  if (!req.user || !roles.includes(req.user.role)) return next(new HttpError(403, 'You are not authorized to access this resource.'));
  return next();
};
