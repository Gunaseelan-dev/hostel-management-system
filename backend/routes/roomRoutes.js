const express = require('express');
const { body } = require('express-validator');
const {
  getRooms,
  getRoomById,
  createRoom,
  updateRoom,
  deleteRoom,
  allocateRoom,
  deallocateRoom,
} = require('../controllers/roomController');
const { protect, authorize } = require('../middleware/authMiddleware');
const validate = require('../middleware/validateMiddleware');

const router = express.Router();

router.use(protect, authorize('admin'));

router.get('/', getRooms);
router.get('/:id', getRoomById);

router.post(
  '/',
  [
    body('roomNumber').trim().notEmpty().withMessage('Room number is required'),
    body('block').trim().notEmpty().withMessage('Block is required'),
    body('floor').isInt({ min: 0 }).withMessage('Floor must be a non-negative integer'),
    body('type')
      .optional()
      .isIn(['single', 'double', 'triple', 'dorm'])
      .withMessage('Invalid room type'),
    body('capacity').isInt({ min: 1, max: 20 }).withMessage('Capacity must be between 1 and 20'),
    body('monthlyFee').isFloat({ min: 0 }).withMessage('Monthly fee must be >= 0'),
  ],
  validate,
  createRoom
);

router.put(
  '/:id',
  [
    body('floor').optional().isInt({ min: 0 }).withMessage('Floor must be a non-negative integer'),
    body('capacity')
      .optional()
      .isInt({ min: 1, max: 20 })
      .withMessage('Capacity must be between 1 and 20'),
    body('monthlyFee').optional().isFloat({ min: 0 }).withMessage('Monthly fee must be >= 0'),
    body('type')
      .optional()
      .isIn(['single', 'double', 'triple', 'dorm'])
      .withMessage('Invalid room type'),
    body('status')
      .optional()
      .isIn(['available', 'full', 'maintenance'])
      .withMessage('Invalid room status'),
  ],
  validate,
  updateRoom
);

router.delete('/:id', deleteRoom);

router.post(
  '/allocate',
  [
    body('studentId').isMongoId().withMessage('Valid studentId is required'),
    body('roomId').isMongoId().withMessage('Valid roomId is required'),
  ],
  validate,
  allocateRoom
);

router.post(
  '/deallocate',
  [body('studentId').isMongoId().withMessage('Valid studentId is required')],
  validate,
  deallocateRoom
);

module.exports = router;
