import { Router } from 'express';
import { createSubject, deleteSubject, getAdminSubject, getSubject, listAdminSubjects, listSubjects, updateSubject } from '../controllers/subject.controller.js';
import { requireAuth, requireRole } from '../middlewares/auth.middleware.js';

const router = Router();
router.get('/subjects', listSubjects);
router.get('/subjects/:id', getSubject);
router.use('/admin/subjects', requireAuth, requireRole('admin'));
router.get('/admin/subjects', listAdminSubjects);
router.post('/admin/subjects', createSubject);
router.get('/admin/subjects/:id', getAdminSubject);
router.patch('/admin/subjects/:id', updateSubject);
router.delete('/admin/subjects/:id', deleteSubject);
export default router;
