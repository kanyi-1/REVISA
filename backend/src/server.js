import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApp } from './index.js';
import { connectDatabase } from './config/db.js';
import { logger } from './utils/logger.js';

const currentDir = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(currentDir, '../.env') });

const requiredEnvironment = ['MONGODB_URI', 'JWT_SECRET'];
for (const key of requiredEnvironment) {
  if (!process.env[key]) throw new Error(`${key} is required. Copy backend/.env.example to backend/.env and configure it.`);
}
if (process.env.JWT_SECRET.length < 32) throw new Error('JWT_SECRET must be at least 32 characters.');

await connectDatabase();
const port = Number(process.env.PORT ?? 3000);
const app = createApp();
const server = app.listen(port, () => logger.info('Revisa API listening', { port, environment: process.env.NODE_ENV ?? 'development' }));

const shutdown = async (signal) => {
  logger.info('Shutting down', { signal });
  server.close(async () => {
    const mongoose = await import('mongoose');
    await mongoose.default.disconnect();
    process.exit(0);
  });
};
process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
