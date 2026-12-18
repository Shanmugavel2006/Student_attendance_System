import express from 'express';
import {
  getClassTimetable,
  getExamTimetable,
  addClassTimetable,
  deleteClassTimetable,
  saveAllTimetables,
  updateClassTimetable,
  addExamTimetable,
  deleteExamTimetable
} from '../controllers/timetableController.js';
import { verifyToken, isStaff } from '../middleware/authMiddleware.js';

const router = express.Router();

router.get('/class', verifyToken, getClassTimetable);
router.post('/class', verifyToken, isStaff, addClassTimetable);
router.post('/class/save-all', verifyToken, isStaff, saveAllTimetables);
router.put('/class/:id', verifyToken, isStaff, updateClassTimetable);
router.delete('/class/:id', verifyToken, isStaff, deleteClassTimetable);

router.get('/exam', verifyToken, getExamTimetable);
router.post('/exam', verifyToken, isStaff, addExamTimetable);
router.delete('/exam/:id', verifyToken, isStaff, deleteExamTimetable);

export default router;
