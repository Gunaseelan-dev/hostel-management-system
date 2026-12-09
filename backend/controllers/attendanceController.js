const Attendance = require('../models/Attendance');
const Student = require('../models/Student');

/**
 * POST /api/attendance/mark
 * Marks or updates attendance for one or more students on a given date (YYYY-MM-DD).
 */
const markAttendance = async (req, res, next) => {
  try {
    const { date, records } = req.body;

    const studentIds = records.map((r) => r.studentId);
    const validStudents = await Student.find({ _id: { $in: studentIds } }).select('_id');
    const validSet = new Set(validStudents.map((s) => String(s._id)));

    const missing = studentIds.filter((id) => !validSet.has(String(id)));
    if (missing.length > 0) {
      return res.status(404).json({ message: `Student(s) not found: ${missing.join(', ')}` });
    }

    const operations = records.map((record) => ({
      updateOne: {
        filter: { student: record.studentId, date },
        update: {
          $set: {
            student: record.studentId,
            date,
            status: record.status,
            remarks: record.remarks || '',
            markedBy: req.user._id,
          },
        },
        upsert: true,
      },
    }));

    await Attendance.bulkWrite(operations);

    const saved = await Attendance.find({ date, student: { $in: studentIds } })
      .populate('student', 'rollNumber name department room')
      .sort({ createdAt: -1 });

    return res.status(200).json({
      message: `Attendance saved for ${records.length} student(s) on ${date}`,
      date,
      records: saved,
    });
  } catch (error) {
    return next(error);
  }
};

/**
 * GET /api/attendance
 * View attendance records filtered by date, date range, status, or studentId.
 */
const getAttendance = async (req, res, next) => {
  try {
    const { date, startDate, endDate, status, studentId } = req.query;
    const filter = {};

    if (date) {
      filter.date = date;
    } else if (startDate || endDate) {
      filter.date = {};
      if (startDate) filter.date.$gte = startDate;
      if (endDate) filter.date.$lte = endDate;
    }

    if (status) filter.status = status;
    if (studentId) filter.student = studentId;

    const records = await Attendance.find(filter)
      .populate({
        path: 'student',
        select: 'rollNumber name department year room',
        populate: { path: 'room', select: 'roomNumber block' },
      })
      .sort({ date: -1, createdAt: -1 });

    return res.status(200).json({ count: records.length, records });
  } catch (error) {
    return next(error);
  }
};

/**
 * GET /api/attendance/report
 * Aggregated attendance report per student over an optional date range.
 */
const getAttendanceReport = async (req, res, next) => {
  try {
    const { startDate, endDate } = req.query;
    const matchStage = {};

    if (startDate || endDate) {
      matchStage.date = {};
      if (startDate) matchStage.date.$gte = startDate;
      if (endDate) matchStage.date.$lte = endDate;
    }

    const report = await Attendance.aggregate([
      { $match: matchStage },
      {
        $group: {
          _id: '$student',
          totalDays: { $sum: 1 },
          presentCount: { $sum: { $cond: [{ $eq: ['$status', 'present'] }, 1, 0] } },
          absentCount: { $sum: { $cond: [{ $eq: ['$status', 'absent'] }, 1, 0] } },
          leaveCount: { $sum: { $cond: [{ $eq: ['$status', 'leave'] }, 1, 0] } },
        },
      },
      {
        $lookup: {
          from: 'students',
          localField: '_id',
          foreignField: '_id',
          as: 'student',
        },
      },
      { $unwind: '$student' },
      {
        $project: {
          _id: 0,
          studentId: '$student._id',
          rollNumber: '$student.rollNumber',
          name: '$student.name',
          department: '$student.department',
          totalDays: 1,
          presentCount: 1,
          absentCount: 1,
          leaveCount: 1,
          attendancePercentage: {
            $cond: [
              { $gt: ['$totalDays', 0] },
              { $round: [{ $multiply: [{ $divide: ['$presentCount', '$totalDays'] }, 100] }, 1] },
              0,
            ],
          },
        },
      },
      { $sort: { rollNumber: 1 } },
    ]);

    return res.status(200).json({ count: report.length, report });
  } catch (error) {
    return next(error);
  }
};

module.exports = {
  markAttendance,
  getAttendance,
  getAttendanceReport,
};
