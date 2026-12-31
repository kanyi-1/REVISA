import { before, after, test } from 'node:test';
import assert from 'node:assert/strict';
import bcrypt from 'bcryptjs';
import request from 'supertest';
import mongoose from 'mongoose';
import { createApp } from '../src/index.js';
import { User } from '../src/models/user.model.js';
import { Subject } from '../src/models/subject.model.js';
import { Quiz } from '../src/models/quiz.model.js';
import { Attempt } from '../src/models/attempt.model.js';

let app;
let studentToken;
let otherStudentToken;
let adminToken;
let quizId;
let subjectId;

const login = async (email, password) => {
  const response = await request(app).post('/api/v1/auth/login').send({ email, password });
  assert.equal(response.status, 200);
  return response.body.data.token;
};

before(async () => {
  process.env.JWT_SECRET = 'test-secret-that-is-long-enough-for-tests-2026';
  process.env.JWT_EXPIRES_IN = '1h';
  const testUri = process.env.MONGODB_TEST_URI ?? 'mongodb://127.0.0.1:27017/revisa_test';
  await mongoose.connect(testUri);
  await mongoose.connection.dropDatabase();
  app = createApp();
  const passwordHash = await bcrypt.hash('Student-password-2026!', 4);
  await User.create([
    { name: 'Student One', email: 'student1@example.test', passwordHash, role: 'student' },
    { name: 'Student Two', email: 'student2@example.test', passwordHash, role: 'student' },
    { name: 'Teacher', email: 'teacher@example.test', passwordHash, role: 'admin' }
  ]);
  studentToken = await login('student1@example.test', 'Student-password-2026!');
  otherStudentToken = await login('student2@example.test', 'Student-password-2026!');
  adminToken = await login('teacher@example.test', 'Student-password-2026!');
  const subject = await Subject.create({ name: 'Mathematics', description: 'Number skills.' });
  subjectId = String(subject._id);
  const quiz = await Quiz.create({
    subject: subject._id,
    title: 'Number facts',
    topic: 'Arithmetic',
    maxAttempts: 2,
    questions: [
      { prompt: 'What is 2 + 2?', options: ['3', '4'], correctIndex: 1 },
      { prompt: 'What is 5 - 3?', options: ['2', '3'], correctIndex: 0 }
    ]
  });
  quizId = String(quiz._id);
});

after(async () => {
  await mongoose.disconnect();
});

test('registration always creates students and prevents role mass assignment', async () => {
  const response = await request(app).post('/api/v1/auth/register').send({ name: 'New Student', email: 'new@example.test', password: 'A-long-password-2026!', role: 'admin' });
  assert.equal(response.status, 400);
  const created = await request(app).post('/api/v1/auth/register').send({ name: 'New Student', email: 'new@example.test', password: 'A-long-password-2026!' });
  assert.equal(created.status, 201);
  assert.equal(created.body.data.user.role, 'student');
  assert.equal((await User.findOne({ email: 'new@example.test' }).select('+passwordHash')).passwordHash.length > 30, true);
});

test('students cannot access admin routes and public quizzes hide correct answers', async () => {
  const forbidden = await request(app).get('/api/v1/admin/subjects').set('Authorization', `Bearer ${studentToken}`);
  assert.equal(forbidden.status, 403);
  const list = await request(app).get(`/api/v1/quizzes?subject=${subjectId}`);
  assert.equal(list.status, 200);
  assert.equal(list.body.data.items[0].questions[0].correctIndex, undefined);
  const detail = await request(app).get(`/api/v1/quizzes/${quizId}`);
  assert.equal(detail.status, 200);
  assert.equal(detail.body.data.questions[0].correctIndex, undefined);
});

test('students can start, save and submit; the server scores and prevents resubmission', async () => {
  const started = await request(app).post(`/api/v1/quizzes/${quizId}/attempts`).set('Authorization', `Bearer ${studentToken}`);
  assert.equal(started.status, 201);
  const { id, questions } = started.body.data;
  assert.equal(questions[0].correctIndex, undefined);
  const answers = questions.map((question, index) => ({ questionId: question.questionId, selectedIndex: index === 0 ? 1 : 0 }));
  const saved = await request(app).patch(`/api/v1/attempts/${id}/answers`).set('Authorization', `Bearer ${studentToken}`).send({ answers });
  assert.equal(saved.status, 200);
  const result = await request(app).post(`/api/v1/attempts/${id}/submit`).set('Authorization', `Bearer ${studentToken}`);
  assert.equal(result.status, 200);
  assert.equal(result.body.data.score, 2);
  assert.equal(result.body.data.total, 2);
  assert.equal(result.body.data.percentage, 100);
  assert.ok(result.body.data.answers[0].correctIndex >= 0);
  const duplicate = await request(app).post(`/api/v1/attempts/${id}/submit`).set('Authorization', `Bearer ${studentToken}`);
  assert.equal(duplicate.status, 409);
});

test('students cannot access another student’s attempt and logout revokes the JWT', async () => {
  const started = await request(app).post(`/api/v1/quizzes/${quizId}/attempts`).set('Authorization', `Bearer ${otherStudentToken}`);
  assert.equal(started.status, 201);
  const id = started.body.data.id;
  const denied = await request(app).get(`/api/v1/attempts/${id}`).set('Authorization', `Bearer ${studentToken}`);
  assert.equal(denied.status, 403);
  const loggedOut = await request(app).post('/api/v1/auth/logout').set('Authorization', `Bearer ${otherStudentToken}`);
  assert.equal(loggedOut.status, 200);
  const me = await request(app).get('/api/v1/auth/me').set('Authorization', `Bearer ${otherStudentToken}`);
  assert.equal(me.status, 401);
});

test('admin can create educational content and students cannot retrieve unpublished quizzes', async () => {
  const response = await request(app).post('/api/v1/admin/quizzes').set('Authorization', `Bearer ${adminToken}`).send({
    subject: subjectId,
    title: 'Draft quiz', topic: 'Fractions', published: false,
    questions: [{ prompt: 'One half equals?', options: ['0.5', '2'], correctIndex: 0 }]
  });
  assert.equal(response.status, 201, JSON.stringify(response.body));
  const hidden = await request(app).get(`/api/v1/quizzes/${response.body.data._id}`);
  assert.equal(hidden.status, 404);
  const video = await request(app).post('/api/v1/admin/video-links').set('Authorization', `Bearer ${adminToken}`).send({ quiz: response.body.data._id, title: 'Lesson', url: 'https://youtu.be/abc123XYZ00' });
  assert.equal(video.status, 201);
});

test('attempt snapshots survive quiz edits and expired attempts grade unanswered questions as incorrect', async () => {
  const quiz = await Quiz.create({
    subject: subjectId,
    title: 'Timed snapshot', topic: 'Fractions', timeLimitMinutes: 1, maxAttempts: 2,
    questions: [{ prompt: 'Original prompt?', options: ['Yes', 'No'], correctIndex: 0 }]
  });
  const started = await request(app).post(`/api/v1/quizzes/${quiz._id}/attempts`).set('Authorization', `Bearer ${studentToken}`);
  assert.equal(started.status, 201);
  await Quiz.updateOne({ _id: quiz._id }, { $set: { questions: [{ prompt: 'Updated prompt?', options: ['A', 'B'], correctIndex: 1 }] } });
  await Attempt.updateOne({ _id: started.body.data.id }, { $set: { startedAt: new Date(Date.now() - 61000) } });
  const submitted = await request(app).post(`/api/v1/attempts/${started.body.data.id}/submit`).set('Authorization', `Bearer ${studentToken}`);
  assert.equal(submitted.status, 200);
  assert.equal(submitted.body.data.score, 0);
  assert.equal(submitted.body.data.answers[0].prompt, 'Original prompt?');
  assert.equal(submitted.body.data.answers[0].selectedIndex, null);
});
