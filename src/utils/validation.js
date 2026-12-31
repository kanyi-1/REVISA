import { HttpError } from './httpError.js';

const plainObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);

export const requireObject = (value, label = 'Request body') => {
  if (!plainObject(value)) throw new HttpError(400, `${label} must be an object.`);
  for (const key of Object.keys(value)) {
    if (key.startsWith('$') || key.includes('.')) throw new HttpError(400, 'Invalid field name.');
  }
  return value;
};

export const stringField = (value, label, { min = 1, max = 200, optional = false } = {}) => {
  if (optional && value === undefined) return undefined;
  if (typeof value !== 'string') throw new HttpError(400, `${label} must be text.`);
  const clean = value.trim();
  if (clean.length < min || clean.length > max) throw new HttpError(400, `${label} must be ${min}-${max} characters.`);
  return clean;
};

export const safeId = (value, label = 'id') => {
  if (typeof value !== 'string' || !/^[a-f\d]{24}$/i.test(value)) throw new HttpError(400, `Invalid ${label}.`);
  return value;
};

export const pagination = (query) => {
  const page = Number(query.page ?? 1);
  const limit = Number(query.limit ?? 20);
  if (!Number.isInteger(page) || page < 1 || !Number.isInteger(limit) || limit < 1 || limit > 100) {
    throw new HttpError(400, 'page must be positive and limit must be between 1 and 100.');
  }
  return { skip: (page - 1) * limit, limit, page };
};

export const videoUrl = (value) => {
  if (value === undefined || value === '') return '';
  if (typeof value !== 'string' || value.length > 2048) throw new HttpError(400, 'Video URL is invalid.');
  let url;
  try { url = new URL(value); } catch { throw new HttpError(400, 'Video URL is invalid.'); }
  if (url.protocol !== 'https:' || !['youtube.com', 'www.youtube.com', 'youtu.be', 'm.youtube.com'].includes(url.hostname)) {
    throw new HttpError(400, 'Video links must be HTTPS YouTube URLs.');
  }
  return url.toString();
};

export const emailField = (value) => {
  const email = stringField(value, 'Email', { min: 3, max: 254 }).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new HttpError(400, 'Enter a valid email address.');
  return email;
};
