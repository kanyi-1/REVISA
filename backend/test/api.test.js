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
import { VideoLink } from '../src/models/videoLink.model.js';
import { Tutorial } from '../src/models/tutorial.model.js';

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

test('teachers can manage standalone YouTube tutorials and student account access', async () => {
  const created = await request(app).post('/api/v1/admin/tutorials').set('Authorization', `Bearer ${adminToken}`).send({
    subject: subjectId,
    title: 'Algebra lesson',
    topic: 'Algebra',
    description: 'A short introduction.',
    url: 'https://www.youtube.com/shorts/abc123XYZ00',
    active: true
  });
  assert.equal(created.status, 201, JSON.stringify(created.body));
  assert.equal(created.body.data.videoId, 'abc123XYZ00');
  const badUrl = await request(app).post('/api/v1/admin/tutorials').set('Authorization', `Bearer ${adminToken}`).send({
    subject: subjectId, title: 'Not a video', topic: 'Algebra', url: 'https://www.youtube.com/channel/example'
  });
  assert.equal(badUrl.status, 400);
  const publicList = await request(app).get(`/api/v1/tutorials?subject=${subjectId}`);
  assert.equal(publicList.status, 200);
  assert.equal(publicList.body.data.items[0].subject.name, 'Mathematics');

  const deactivated = await request(app).patch(`/api/v1/admin/tutorials/${created.body.data._id}`).set('Authorization', `Bearer ${adminToken}`).send({
    active: false, url: 'https://youtu.be/def456UVW98'
  });
  assert.equal(deactivated.status, 200);
  assert.equal(deactivated.body.data.active, false);
  assert.equal(deactivated.body.data.videoId, 'def456UVW98');
  const hidden = await request(app).get(`/api/v1/tutorials?subject=${subjectId}`);
  assert.equal(hidden.body.data.total, 0);
  const removed = await request(app).delete(`/api/v1/admin/tutorials/${created.body.data._id}`).set('Authorization', `Bearer ${adminToken}`);
  assert.equal(removed.status, 200);

  const students = await request(app).get('/api/v1/admin/students').set('Authorization', `Bearer ${adminToken}`);
  assert.equal(students.status, 200);
  assert.ok(students.body.data.total >= 2);
  assert.equal(students.body.data.items[0].passwordHash, undefined);
  const changed = await request(app).patch(`/api/v1/admin/students/${students.body.data.items[0].id}`).set('Authorization', `Bearer ${adminToken}`).send({ active: false });
  assert.equal(changed.status, 200);
  assert.equal(changed.body.data.active, false);
  const inactiveStudents = await request(app).get('/api/v1/admin/students?active=false').set('Authorization', `Bearer ${adminToken}`);
  assert.ok(inactiveStudents.body.data.items.some((student) => student.id === String(changed.body.data._id)));
  const attempts = await request(app).get('/api/v1/admin/attempts').set('Authorization', `Bearer ${adminToken}`);
  assert.equal(attempts.status, 200);
  assert.ok(attempts.body.data.summary.submitted >= 1);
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

test('admins can permanently delete quizzes or subjects with dependent content and result history', async () => {
  const student = await User.findOne({ email: 'student1@example.test' });
  const createAttempt = (quiz) => Attempt.create({
    student: student._id,
    quiz: quiz._id,
    questionSnapshot: [{ questionId: quiz.questions[0]._id, prompt: quiz.questions[0].prompt, options: quiz.questions[0].options, correctIndex: quiz.questions[0].correctIndex }],
    total: 1,
    startedAt: new Date()
  });
  const quizToDelete = await Quiz.create({
    subject: subjectId,
    title: 'Quiz deletion test',
    topic: 'Testing',
    questions: [{ prompt: 'Delete?', options: ['Yes', 'No'], correctIndex: 0 }]
  });
  const quizAttempt = await createAttempt(quizToDelete);
  await VideoLink.create({ quiz: quizToDelete._id, title: 'Review link', url: 'https://youtu.be/abc123XYZ00' });
  const deletedQuiz = await request(app).delete(`/api/v1/admin/quizzes/${quizToDelete._id}`).set('Authorization', `Bearer ${adminToken}`);
  assert.equal(deletedQuiz.status, 200);
  assert.equal(await Quiz.exists({ _id: quizToDelete._id }), null);
  assert.equal(await Attempt.exists({ _id: quizAttempt._id }), null);
  assert.equal(await VideoLink.exists({ quiz: quizToDelete._id }), null);

  const subject = await Subject.create({ name: 'Cascade deletion test' });
  const quiz = await Quiz.create({
    subject: subject._id,
    title: 'Dependent quiz',
    topic: 'Testing',
    questions: [{ prompt: 'Delete all?', options: ['Yes', 'No'], correctIndex: 0 }]
  });
  const attempt = await createAttempt(quiz);
  await VideoLink.create({ quiz: quiz._id, title: 'Dependent review link', url: 'https://youtu.be/abc123XYZ00' });
  const tutorial = await Tutorial.create({
    subject: subject._id,
    title: 'Dependent tutorial',
    url: 'https://youtu.be/abc123XYZ00',
    videoId: 'abc123XYZ00',
    topic: 'Testing'
  });
  const deletedSubject = await request(app).delete(`/api/v1/admin/subjects/${subject._id}`).set('Authorization', `Bearer ${adminToken}`);
  assert.equal(deletedSubject.status, 200);
  assert.equal(await Subject.exists({ _id: subject._id }), null);
  assert.equal(await Quiz.exists({ _id: quiz._id }), null);
  assert.equal(await Attempt.exists({ _id: attempt._id }), null);
  assert.equal(await VideoLink.exists({ quiz: quiz._id }), null);
  assert.equal(await Tutorial.exists({ _id: tutorial._id }), null);
});

test('teachers can add a student who can then log in, and students cannot add accounts', async () => {
  const account = { name: 'Added Student', email: 'added@example.test', password: 'Added-password-2026!' };
  const denied = await request(app).post('/api/v1/admin/students').set('Authorization', `Bearer ${studentToken}`).send(account);
  assert.equal(denied.status, 403);
  const escalated = await request(app).post('/api/v1/admin/students').set('Authorization', `Bearer ${adminToken}`).send({ ...account, role: 'admin' });
  assert.equal(escalated.status, 400);
  const created = await request(app).post('/api/v1/admin/students').set('Authorization', `Bearer ${adminToken}`).send(account);
  assert.equal(created.status, 201);
  assert.equal(created.body.data.passwordHash, undefined);
  await login(account.email, account.password);
  const duplicate = await request(app).post('/api/v1/admin/students').set('Authorization', `Bearer ${adminToken}`).send(account);
  assert.equal(duplicate.status, 409);
});
