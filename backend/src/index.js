import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import authRoutes from './routes/auth.routes.js';
import subjectRoutes from './routes/subject.routes.js';
import quizRoutes from './routes/quiz.routes.js';
import { errorHandler, notFound } from './middlewares/errorHandler.js';

const currentDir = path.dirname(fileURLToPath(import.meta.url));
const publicDir = path.resolve(currentDir, '../../frontend');

export const createApp = () => {
  const app = express();
  app.disable('x-powered-by');
  const proxyHops = process.env.TRUST_PROXY ? Number(process.env.TRUST_PROXY) : (process.env.NODE_ENV === 'production' ? 1 : false);
  if (proxyHops !== false && (!Number.isInteger(proxyHops) || proxyHops < 1 || proxyHops > 5)) throw new Error('TRUST_PROXY must be an integer from 1 to 5.');
  app.set('trust proxy', proxyHops);
  app.use(helmet({ contentSecurityPolicy: { directives: {
    styleSrc: ["'self'", 'https://fonts.googleapis.com'],
    fontSrc: ["'self'", 'https://fonts.gstatic.com'],
    imgSrc: ["'self'", 'data:', 'https://i.ytimg.com'],
    frameSrc: ["'self'", 'https://www.youtube-nocookie.com']
  } } }));
  const allowedOrigins = (process.env.CORS_ORIGINS ?? '').split(',').map((origin) => origin.trim()).filter(Boolean);
  app.use((req, res, next) => {
    const origin = req.get('origin');
    let sameOrigin = false;
    if (origin) {
      try { sameOrigin = new URL(origin).origin === new URL(`${req.protocol}://${req.get('host')}`).origin; }
      catch { sameOrigin = false; }
    }
    if (!origin || sameOrigin || allowedOrigins.includes(origin)) return next();
    const error = new Error('Origin is not allowed by CORS.');
    error.status = 403;
    error.code = 'CORS_FORBIDDEN';
    return next(error);
  });
  app.use(cors({
    origin: (origin, callback) => callback(null, Boolean(origin)),
    methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization']
  }));
  app.use(express.json({ limit: '50kb', strict: true }));
  app.get('/api/v1/health', (req, res) => res.json({ success: true, data: { status: 'ok' } }));
  app.use('/api/v1/auth', authRoutes);
  app.use('/api/v1', subjectRoutes);
  app.use('/api/v1', quizRoutes);
  app.use(express.static(publicDir));
  app.use('/api', notFound);
  app.use(notFound);
  app.use(errorHandler);
  return app;
};
