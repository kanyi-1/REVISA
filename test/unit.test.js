import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gradeSnapshot } from '../src/utils/grading.js';
import { quizView } from '../src/utils/responses.js';
import { pagination, safeId, videoUrl } from '../src/utils/validation.js';
import request from 'supertest';
import { createApp } from '../src/index.js';

const app = createApp();

test('grading calculates correct, incorrect, and percentage values from the snapshot', () => {
  const questions = [
    { questionId: 'aaaaaaaaaaaaaaaaaaaaaaaa', correctIndex: 1 },
    { questionId: 'bbbbbbbbbbbbbbbbbbbbbbbb', correctIndex: 0 },
    { questionId: 'cccccccccccccccccccccccc', correctIndex: 2 }
  ];
  const answers = [
    { questionId: questions[0].questionId, selectedIndex: 1 },
    { questionId: questions[1].questionId, selectedIndex: 1 },
    { questionId: questions[2].questionId, selectedIndex: 2 }
  ];
  const result = gradeSnapshot(questions, answers);
  assert.equal(result.score, 2);
  assert.equal(result.total, 3);
  assert.equal(result.percentage, 67);
  assert.deepEqual(result.answers.map(({ correct }) => correct), [true, false, true]);
});

test('grading rejects missing or duplicated answers', () => {
  const questions = [{ questionId: 'aaaaaaaaaaaaaaaaaaaaaaaa', correctIndex: 0 }];
  assert.throws(() => gradeSnapshot(questions, []), /Answer every question/);
  assert.throws(() => gradeSnapshot(questions, [
    { questionId: questions[0].questionId, selectedIndex: 0 },
    { questionId: questions[0].questionId, selectedIndex: 1 }
  ]), /Answer every question/);
});

test('public quiz projection omits correct indexes while admin projection can include them', () => {
  const quiz = { title: 'Test', questions: [{ prompt: '2 + 2?', options: ['3', '4'], correctIndex: 1 }] };
  assert.equal(quizView(quiz).questions[0].correctIndex, undefined);
  assert.equal(quizView(quiz, { revealAnswers: true }).questions[0].correctIndex, 1);
});

test('input helpers accept supported YouTube forms and reject unsafe values', () => {
  assert.equal(videoUrl('https://youtu.be/abc123XYZ00'), 'https://youtu.be/abc123XYZ00');
  assert.equal(videoUrl('https://www.youtube.com/watch?v=abc123XYZ00'), 'https://www.youtube.com/watch?v=abc123XYZ00');
  assert.throws(() => videoUrl('javascript:alert(1)'), /Video link/);
  assert.throws(() => safeId({ $ne: null }), /Invalid id/);
  assert.deepEqual(pagination({ page: '2', limit: '10' }), { skip: 10, limit: 10, page: 2 });
  assert.throws(() => pagination({ limit: '101' }), /limit must be/);
});

test('API health, authentication gate, and registration validation return useful statuses', async () => {
  const health = await request(app).get('/api/v1/health');
  assert.equal(health.status, 200);
  assert.equal(health.body.data.status, 'ok');
  const privateRoute = await request(app).get('/api/v1/admin/quizzes');
  assert.equal(privateRoute.status, 401);
  const invalidRegistration = await request(app).post('/api/v1/auth/register').send({ email: 'not-an-email' });
  assert.equal(invalidRegistration.status, 400);
});

test('CORS allows same-origin module requests and rejects an unlisted site', async () => {
  const sameOrigin = await request(app).get('/api/v1/health').set('Host', 'revisa.test').set('Origin', 'http://revisa.test');
  assert.equal(sameOrigin.status, 200);
  assert.equal(sameOrigin.headers['access-control-allow-origin'], 'http://revisa.test');
  const unlisted = await request(app).get('/api/v1/health').set('Host', 'revisa.test').set('Origin', 'https://unlisted.example');
  assert.equal(unlisted.status, 403);
});
