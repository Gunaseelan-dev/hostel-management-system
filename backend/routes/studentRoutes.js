const express = require('express');
const { body } = require('express-validator');
const {
  getStudents,
  getStudentById,
  createStudent,
  updateStudent,
  deleteStudent,
} = require('../controllers/studentController');
const { protect, authorize } = require('../middleware/authMiddleware');
const validate = require('../middleware/validateMiddleware');

const router = express.Router();

router.use(protect, authorize('admin'));

router.get('/', getStudents);
router.get('/:id', getStudentById);

router.post(
  '/',
  [
    body('rollNumber').trim().notEmpty().withMessage('Roll number is required'),
    body('name')
      .trim()
      .isLength({ min: 2, max: 100 })
      .withMessage('Name must be between 2 and 100 characters'),
    body('email').trim().isEmail().withMessage('Valid email is required').normalizeEmail(),
    body('phone').trim().notEmpty().withMessage('Phone number is required'),
    body('department').trim().notEmpty().withMessage('Department is required'),
    body('year').isInt({ min: 1, max: 6 }).withMessage('Year must be between 1 and 6'),
    body('password')
      .optional({ checkFalsy: true })
      .isLength({ min: 6 })
      .withMessage('Password must be at least 6 characters'),
  ],
  validate,
  createStudent
);

router.put(
  '/:id',
  [
    body('email').optional().trim().isEmail().withMessage('Valid email is required').normalizeEmail(),
    body('year').optional().isInt({ min: 1, max: 6 }).withMessage('Year must be between 1 and 6'),
    body('status').optional().isIn(['active', 'inactive']).withMessage('Invalid status'),
  ],
  validate,
  updateStudent
);

router.delete('/:id', deleteStudent);

module.exports = router;
