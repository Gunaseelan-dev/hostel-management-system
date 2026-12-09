const Student = require('../models/Student');
const Attendance = require('../models/Attendance');
const FeePayment = require('../models/FeePayment');
const { createUploadUrl, createDownloadUrl } = require('../config/s3');

/**
 * Resolves the Student record linked to the currently authenticated user.
 */
const resolveStudentForUser = async (user) => {
  let student = null;
  if (user.studentProfile) {
    student = await Student.findById(user.studentProfile).populate(
      'room',
      'roomNumber block floor type capacity occupiedCount monthlyFee amenities status'
    );
  }
  if (!student) {
    student = await Student.findOne({ email: user.email }).populate(
      'room',
      'roomNumber block floor type capacity occupiedCount monthlyFee amenities status'
    );
    if (student) {
      user.studentProfile = student._id;
      await user.save();
      if (!student.user) {
        student.user = user._id;
        await student.save();
      }
    }
  }
  return student;
};

/**
 * GET /api/portal/me
 * Returns the logged-in student's profile and allocated room.
 */
const getMyProfile = async (req, res, next) => {
  try {
    const student = await resolveStudentForUser(req.user);
    if (!student) {
      return res.status(404).json({
        message: 'No student profile is linked to your account yet. Please contact the hostel admin.',
      });
    }
    return res.status(200).json({ student });
  } catch (error) {
    return next(error);
  }
};

/**
 * GET /api/portal/attendance
 * Returns the logged-in student's personal attendance history and summary.
 */
const getMyAttendance = async (req, res, next) => {
  try {
    const student = await resolveStudentForUser(req.user);
    if (!student) {
      return res.status(404).json({ message: 'Student profile not found' });
    }

    const records = await Attendance.find({ student: student._id }).sort({ date: -1 });
    const summary = records.reduce(
      (acc, r) => {
        acc.total += 1;
        acc[r.status] += 1;
        return acc;
      },
      { total: 0, present: 0, absent: 0, leave: 0 }
    );
    summary.attendancePercentage =
      summary.total > 0 ? Math.round((summary.present / summary.total) * 1000) / 10 : 0;

    return res.status(200).json({ summary, records });
  } catch (error) {
    return next(error);
  }
};

/**
 * GET /api/portal/fees
 * Returns the logged-in student's fee payment status and history.
 */
const getMyFees = async (req, res, next) => {
  try {
    const student = await resolveStudentForUser(req.user);
    if (!student) {
      return res.status(404).json({ message: 'Student profile not found' });
    }

    const fees = await FeePayment.find({ student: student._id }).sort({ year: -1, month: -1 });
    const summary = fees.reduce(
      (acc, fee) => {
        acc.totalBilled += fee.amount;
        acc.totalPaid += fee.paidAmount;
        return acc;
      },
      { totalBilled: 0, totalPaid: 0 }
    );
    summary.totalPending = Math.max(0, summary.totalBilled - summary.totalPaid);

    return res.status(200).json({ summary, fees });
  } catch (error) {
    return next(error);
  }
};

/**
 * POST /api/portal/document-upload-url
 * Generates an S3 pre-signed PUT URL for uploading the student's ID document.
 */
const getMyDocumentUploadUrl = async (req, res, next) => {
  try {
    const student = await resolveStudentForUser(req.user);
    if (!student) {
      return res.status(404).json({ message: 'Student profile not found' });
    }

    const { fileName, contentType } = req.body;
    const sanitizedName = fileName.replace(/[^a-zA-Z0-9._-]/g, '_');
    const key = `students/${student._id}/${Date.now()}-${sanitizedName}`;

    const signed = await createUploadUrl(key, contentType);
    student.documentKey = signed.key;
    student.documentName = fileName;
    await student.save();

    return res.status(200).json(signed);
  } catch (error) {
    return next(error);
  }
};

/**
 * GET /api/portal/document-download-url
 * Generates an S3 pre-signed GET URL for viewing the student's uploaded document.
 */
const getMyDocumentDownloadUrl = async (req, res, next) => {
  try {
    const student = await resolveStudentForUser(req.user);
    if (!student || !student.documentKey) {
      return res.status(404).json({ message: 'No uploaded document found' });
    }

    const signed = await createDownloadUrl(student.documentKey);
    return res.status(200).json({ ...signed, fileName: student.documentName });
  } catch (error) {
    return next(error);
  }
};

module.exports = {
  getMyProfile,
  getMyAttendance,
  getMyFees,
  getMyDocumentUploadUrl,
  getMyDocumentDownloadUrl,
};
