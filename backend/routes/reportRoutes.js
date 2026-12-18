import express from 'express';
import { getHeadDashboardStats, getAttendanceReports, getSmsLogs, headSendSMS, getClassesMeta, getYearWiseAttendance, getStaffDashboardStats } from '../controllers/reportController.js';
import { verifyToken, isHead, isStaff } from '../middleware/authMiddleware.js';

const router = express.Router();

router.get('/classes-meta', verifyToken, getClassesMeta);
router.get('/dashboard-stats', verifyToken, isHead, getHeadDashboardStats);
router.get('/year-wise-attendance', verifyToken, isHead, getYearWiseAttendance);
router.get('/staff-dashboard-stats', verifyToken, isStaff, getStaffDashboardStats);
router.get('/attendance-reports', verifyToken, isHead, getAttendanceReports);
router.get('/sms-logs', verifyToken, isHead, getSmsLogs);
router.post('/send-sms', verifyToken, isHead, headSendSMS);

export default router;
