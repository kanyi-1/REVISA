import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { connectDatabase } from '../config/db.js';
import { User } from '../models/user.model.js';
import { Subject } from '../models/subject.model.js';
import { Quiz } from '../models/quiz.model.js';
import { VideoLink } from '../models/videoLink.model.js';
import { logger } from './logger.js';
import { Buffer } from 'node:buffer';

const currentDir = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(currentDir, '../../.env') });

if (!process.env.ADMIN_EMAIL || !process.env.ADMIN_PASSWORD) throw new Error('ADMIN_EMAIL and ADMIN_PASSWORD must be set in .env before seeding.');
if (process.env.ADMIN_PASSWORD.length < 10 || Buffer.byteLength(process.env.ADMIN_PASSWORD, 'utf8') > 72) throw new Error('ADMIN_PASSWORD must be at least 10 characters and no more than 72 UTF-8 bytes.');

try {
  await connectDatabase();
  const passwordHash = await bcrypt.hash(process.env.ADMIN_PASSWORD, 12);
  const admin = await User.findOneAndUpdate({ email: process.env.ADMIN_EMAIL.toLowerCase() }, {
    $set: { name: process.env.ADMIN_NAME ?? 'Revisa Teacher', passwordHash, role: 'admin', active: true }
  }, { upsert: true, returnDocument: 'after', runValidators: true, setDefaultsOnInsert: true });
  const definitions = [
    { name: 'Mathematics', description: 'Build confidence with core maths topics.' },
    { name: 'Science', description: 'Review biology, chemistry and physics.' },
    { name: 'English', description: 'Practise reading, writing and language skills.' }
  ];
  const subjects = {};
  for (const data of definitions) subjects[data.name] = await Subject.findOneAndUpdate({ name: data.name }, { $set: data, $setOnInsert: { active: true } }, { upsert: true, returnDocument: 'after', runValidators: true });
  const sampleQuizzes = [
    {
      subject: subjects.Mathematics._id,
      title: 'Algebra essentials', topic: 'Algebra', description: 'A short check on expressions and equations.', maxAttempts: 3,
      lessonTitle: 'Algebra Basics: What Is Algebra? — Math Antics', lessonUrl: 'https://www.youtube.com/watch?v=NybHckSEQBI',
      questions: [
        { prompt: 'What is 3x + 2x?', options: ['5x', '5x²', '6x', 'x'], correctIndex: 0 },
        { prompt: 'Solve x + 4 = 9.', options: ['3', '4', '5', '13'], correctIndex: 2 },
        { prompt: 'What is the value of 2a when a = 6?', options: ['8', '12', '26', '36'], correctIndex: 1 }
      ]
    },
    {
      subject: subjects.Science._id,
      title: 'Forces and motion', topic: 'Physics', description: 'Check your understanding of everyday forces.', maxAttempts: 3,
      lessonTitle: 'Newton’s first law — Khan Academy', lessonUrl: 'https://www.youtube.com/watch?v=rjkQcfw5fkM',
      questions: [
        { prompt: 'Which unit measures force?', options: ['Joule', 'Newton', 'Watt', 'Metre'], correctIndex: 1 },
        { prompt: 'A balanced force changes an object’s motion.', options: ['True', 'False'], correctIndex: 1 }
      ]
    }
  ];
  for (const data of sampleQuizzes) {
    const quiz = await Quiz.findOneAndUpdate({ title: data.title, topic: data.topic }, { $set: { ...data, published: true } }, { upsert: true, returnDocument: 'after', runValidators: true });
    await VideoLink.findOneAndUpdate({ quiz: quiz._id }, { $set: { title: data.lessonTitle, url: data.lessonUrl, published: true } }, { upsert: true, returnDocument: 'after' });
  }
  logger.info('Seed complete', { adminEmail: admin.email, subjects: definitions.length, quizzes: sampleQuizzes.length });
} finally {
  await mongoose.disconnect();
}
