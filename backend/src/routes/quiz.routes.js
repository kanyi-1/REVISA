import { Router } from 'express';
import { createQuiz, createVideoLink, deleteQuiz, deleteVideoLink, getAdminQuiz, getQuiz, listAdminQuizzes, listAdminVideoLinks, listQuizzes, listVideoLinks, updateQuiz, updateVideoLink } from '../controllers/quiz.controller.js';
import { getAdminAttempt, listAdminAttempts, listMyAttempts, getAttempt, saveAnswers, startAttempt, submitAttempt } from '../controllers/attempt.controller.js';
import { createTutorial, deleteTutorial, listAdminTutorials, listTutorials, updateTutorial } from '../controllers/tutorial.controller.js';
import { listStudents, updateStudent } from '../controllers/student.controller.js';
import { requireAuth, requireRole } from '../middlewares/auth.middleware.js';

const router = Router();
router.get('/quizzes', listQuizzes);
router.get('/quizzes/:id', getQuiz);
router.get('/video-links', listVideoLinks);
router.get('/tutorials', listTutorials);

router.use(requireAuth);
router.post('/quizzes/:quizId/attempts', requireRole('student'), startAttempt);
router.patch('/attempts/:id/answers', requireRole('student'), saveAnswers);
router.post('/attempts/:id/submit', requireRole('student'), submitAttempt);
router.get('/attempts/:id', requireRole('student'), getAttempt);
router.get('/students/me/attempts', requireRole('student'), listMyAttempts);

router.use('/admin', requireRole('admin'));
router.get('/admin/quizzes', listAdminQuizzes);
router.post('/admin/quizzes', createQuiz);
router.get('/admin/quizzes/:id', getAdminQuiz);
router.patch('/admin/quizzes/:id', updateQuiz);
router.delete('/admin/quizzes/:id', deleteQuiz);
router.get('/admin/video-links', listAdminVideoLinks);
router.post('/admin/video-links', createVideoLink);
router.patch('/admin/video-links/:id', updateVideoLink);
router.delete('/admin/video-links/:id', deleteVideoLink);
router.get('/admin/tutorials', listAdminTutorials);
router.post('/admin/tutorials', createTutorial);
router.patch('/admin/tutorials/:id', updateTutorial);
router.delete('/admin/tutorials/:id', deleteTutorial);
router.get('/admin/students', listStudents);
router.patch('/admin/students/:id', updateStudent);
router.get('/admin/attempts', listAdminAttempts);
router.get('/admin/attempts/:id', getAdminAttempt);
export default router;
