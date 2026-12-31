// Copies subjects, quizzes, lesson links and tutorials from the local database
// (MONGODB_URI in backend/.env) to TARGET_URI. Users and attempts are not copied.
// Nothing is deleted, and running it twice does not create duplicates.
import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import mongoose from 'mongoose';

const currentDir = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(currentDir, '../../.env') });

const { MONGODB_URI, TARGET_URI } = process.env;
if (!MONGODB_URI || !TARGET_URI) throw new Error('MONGODB_URI (in backend/.env) and TARGET_URI are both required.');
if (MONGODB_URI === TARGET_URI) throw new Error('The source and target databases are the same.');

const source = await mongoose.createConnection(MONGODB_URI).asPromise();
const target = await mongoose.createConnection(TARGET_URI).asPromise();

const upsert = async (name, filter, { _id, ...fields }) => {
  const collection = target.collection(name);
  await collection.updateOne(filter, { $set: fields, $setOnInsert: filter._id ? {} : { _id } }, { upsert: true });
  return (await collection.findOne(filter))._id;
};
const readAll = (name) => source.collection(name).find().toArray();

try {
  const subjectIds = new Map();
  const quizIds = new Map();
  const counts = { subjects: 0, quizzes: 0, videolinks: 0, tutorials: 0 };

  for (const subject of await readAll('subjects')) {
    subjectIds.set(String(subject._id), await upsert('subjects', { name: subject.name }, subject));
    counts.subjects += 1;
  }
  for (const quiz of await readAll('quizzes')) {
    const subject = subjectIds.get(String(quiz.subject));
    if (!subject) continue;
    quizIds.set(String(quiz._id), await upsert('quizzes', { subject, title: quiz.title, topic: quiz.topic }, { ...quiz, subject }));
    counts.quizzes += 1;
  }
  for (const link of await readAll('videolinks')) {
    const quiz = quizIds.get(String(link.quiz));
    if (!quiz) continue;
    await upsert('videolinks', { quiz }, { ...link, quiz });
    counts.videolinks += 1;
  }
  for (const tutorial of await readAll('tutorials')) {
    const subject = subjectIds.get(String(tutorial.subject));
    if (!subject) continue;
    await upsert('tutorials', { subject, videoId: tutorial.videoId, title: tutorial.title }, { ...tutorial, subject });
    counts.tutorials += 1;
  }
  console.log('Copied:', counts);
} finally {
  await source.close();
  await target.close();
}
