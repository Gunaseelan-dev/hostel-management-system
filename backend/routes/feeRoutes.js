const express = require('express');
const { body } = require('express-validator');
const {
  getFees,
  createFeeRecord,
  updateFeeRecord,
  deleteFeeRecord,
  getFeeReport,
} = require('../controllers/feeController');
const { protect, authorize } = require('../middleware/authMiddleware');
const validate = require('../middleware/validateMiddleware');

const router = express.Router();

router.use(protect, authorize('admin'));

router.get('/', getFees);
router.get('/report', getFeeReport);

router.post(
  '/',
  [
    body('studentId').isMongoId().withMessage('Valid studentId is required'),
    body('month').isInt({ min: 1, max: 12 }).withMessage('Month must be between 1 and 12'),
    body('year').isInt({ min: 2020, max: 2100 }).withMessage('Valid year is required'),
    body('amount').isFloat({ min: 0 }).withMessage('Amount must be >= 0'),
    body('paidAmount').optional().isFloat({ min: 0 }).withMessage('Paid amount must be >= 0'),
    body('dueDate').isISO8601().withMessage('Valid dueDate is required'),
    body('paymentMethod')
      .optional()
      .isIn(['cash', 'upi', 'card', 'bank_transfer', 'other'])
      .withMessage('Invalid payment method'),
  ],
  validate,
  createFeeRecord
);

router.put(
  '/:id',
  [
    body('amount').optional().isFloat({ min: 0 }).withMessage('Amount must be >= 0'),
    body('paidAmount').optional().isFloat({ min: 0 }).withMessage('Paid amount must be >= 0'),
    body('dueDate').optional().isISO8601().withMessage('Valid dueDate is required'),
    body('paymentMethod')
      .optional()
      .isIn(['cash', 'upi', 'card', 'bank_transfer', 'other'])
      .withMessage('Invalid payment method'),
  ],
  validate,
  updateFeeRecord
);

router.delete('/:id', deleteFeeRecord);

module.exports = router;
