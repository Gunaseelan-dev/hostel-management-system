const express = require('express');
const { body } = require('express-validator');
const {
  markAttendance,
  getAttendance,
  getAttendanceReport,
} = require('../controllers/attendanceController');
const { protect, authorize } = require('../middleware/authMiddleware');
const validate = require('../middleware/validateMiddleware');

const router = express.Router();

router.use(protect, authorize('admin'));

router.get('/', getAttendance);
router.get('/report', getAttendanceReport);

router.post(
  '/mark',
  [
    body('date')
      .matches(/^\d{4}-\d{2}-\d{2}$/)
      .withMessage('Date must be in YYYY-MM-DD format'),
    body('records')
      .isArray({ min: 1 })
      .withMessage('At least one student attendance record is required'),
    body('records.*.studentId').isMongoId().withMessage('Valid studentId is required'),
    body('records.*.status')
      .isIn(['present', 'absent', 'leave'])
      .withMessage('Status must be present, absent, or leave'),
  ],
  validate,
  markAttendance
);

module.exports = router;
