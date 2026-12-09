const express = require('express');
const { body } = require('express-validator');
const {
  getMyProfile,
  getMyAttendance,
  getMyFees,
  getMyDocumentUploadUrl,
  getMyDocumentDownloadUrl,
} = require('../controllers/portalController');
const { protect, authorize } = require('../middleware/authMiddleware');
const validate = require('../middleware/validateMiddleware');

const router = express.Router();

router.use(protect, authorize('student', 'admin'));

router.get('/me', getMyProfile);
router.get('/attendance', getMyAttendance);
router.get('/fees', getMyFees);

router.post(
  '/document-upload-url',
  [
    body('fileName').trim().notEmpty().withMessage('fileName is required'),
    body('contentType').trim().notEmpty().withMessage('contentType is required'),
  ],
  validate,
  getMyDocumentUploadUrl
);

router.get('/document-download-url', getMyDocumentDownloadUrl);

module.exports = router;
