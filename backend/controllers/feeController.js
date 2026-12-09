const FeePayment = require('../models/FeePayment');
const Student = require('../models/Student');

/**
 * GET /api/fees
 * List fee records with filters (status, month, year, studentId, search).
 */
const getFees = async (req, res, next) => {
  try {
    const { status, month, year, studentId, search } = req.query;
    const filter = {};

    if (status) filter.status = status;
    if (month) filter.month = Number(month);
    if (year) filter.year = Number(year);
    if (studentId) filter.student = studentId;

    if (search) {
      const regex = new RegExp(search.trim(), 'i');
      const matchedStudents = await Student.find({
        $or: [{ name: regex }, { rollNumber: regex }, { email: regex }],
      }).select('_id');
      filter.student = { $in: matchedStudents.map((s) => s._id) };
    }

    const fees = await FeePayment.find(filter)
      .populate({
        path: 'student',
        select: 'rollNumber name email department room',
        populate: { path: 'room', select: 'roomNumber block monthlyFee' },
      })
      .sort({ year: -1, month: -1, createdAt: -1 });

    return res.status(200).json({ count: fees.length, fees });
  } catch (error) {
    return next(error);
  }
};

/**
 * POST /api/fees
 * Create or record a monthly fee payment for a student.
 */
const createFeeRecord = async (req, res, next) => {
  try {
    const {
      studentId,
      month,
      year,
      amount,
      paidAmount = 0,
      dueDate,
      paymentMethod,
      transactionId,
      remarks,
    } = req.body;

    const student = await Student.findById(studentId);
    if (!student) {
      return res.status(404).json({ message: 'Student not found' });
    }

    const fee = await FeePayment.create({
      student: studentId,
      month,
      year,
      amount,
      paidAmount,
      dueDate,
      paymentMethod,
      transactionId,
      remarks,
      recordedBy: req.user._id,
    });

    const populated = await FeePayment.findById(fee._id).populate(
      'student',
      'rollNumber name email department'
    );

    return res.status(201).json({
      message: 'Fee record created successfully',
      fee: populated,
    });
  } catch (error) {
    return next(error);
  }
};

/**
 * PUT /api/fees/:id
 * Update fee record / record payment installment.
 */
const updateFeeRecord = async (req, res, next) => {
  try {
    const fee = await FeePayment.findById(req.params.id);
    if (!fee) {
      return res.status(404).json({ message: 'Fee record not found' });
    }

    const { amount, paidAmount, dueDate, paymentMethod, transactionId, remarks } = req.body;

    if (amount !== undefined) fee.amount = amount;
    if (paidAmount !== undefined) fee.paidAmount = paidAmount;
    if (dueDate !== undefined) fee.dueDate = dueDate;
    if (paymentMethod !== undefined) fee.paymentMethod = paymentMethod;
    if (transactionId !== undefined) fee.transactionId = transactionId;
    if (remarks !== undefined) fee.remarks = remarks;
    fee.recordedBy = req.user._id;

    await fee.save();

    const populated = await FeePayment.findById(fee._id).populate(
      'student',
      'rollNumber name email department'
    );

    return res.status(200).json({
      message: 'Fee record updated successfully',
      fee: populated,
    });
  } catch (error) {
    return next(error);
  }
};

/**
 * DELETE /api/fees/:id
 */
const deleteFeeRecord = async (req, res, next) => {
  try {
    const fee = await FeePayment.findById(req.params.id);
    if (!fee) {
      return res.status(404).json({ message: 'Fee record not found' });
    }
    await fee.deleteOne();
    return res.status(200).json({ message: 'Fee record deleted successfully' });
  } catch (error) {
    return next(error);
  }
};

/**
 * GET /api/fees/report
 * Summary totals and monthly breakdown for fee collection & pending dues.
 */
const getFeeReport = async (req, res, next) => {
  try {
    const { year } = req.query;
    const match = {};
    if (year) match.year = Number(year);

    const [summaryAgg, monthlyBreakdown] = await Promise.all([
      FeePayment.aggregate([
        { $match: match },
        {
          $group: {
            _id: null,
            totalBilled: { $sum: '$amount' },
            totalCollected: { $sum: '$paidAmount' },
            paidCount: { $sum: { $cond: [{ $eq: ['$status', 'paid'] }, 1, 0] } },
            partialCount: { $sum: { $cond: [{ $eq: ['$status', 'partial'] }, 1, 0] } },
            pendingCount: { $sum: { $cond: [{ $eq: ['$status', 'pending'] }, 1, 0] } },
          },
        },
      ]),
      FeePayment.aggregate([
        { $match: match },
        {
          $group: {
            _id: { year: '$year', month: '$month' },
            billed: { $sum: '$amount' },
            collected: { $sum: '$paidAmount' },
            records: { $sum: 1 },
          },
        },
        { $sort: { '_id.year': 1, '_id.month': 1 } },
      ]),
    ]);

    const summary = summaryAgg[0] || {
      totalBilled: 0,
      totalCollected: 0,
      paidCount: 0,
      partialCount: 0,
      pendingCount: 0,
    };

    return res.status(200).json({
      summary: {
        totalBilled: summary.totalBilled,
        totalCollected: summary.totalCollected,
        totalPending: Math.max(0, summary.totalBilled - summary.totalCollected),
        paidCount: summary.paidCount,
        partialCount: summary.partialCount,
        pendingCount: summary.pendingCount,
      },
      monthlyBreakdown: monthlyBreakdown.map((item) => ({
        year: item._id.year,
        month: item._id.month,
        billed: item.billed,
        collected: item.collected,
        pending: Math.max(0, item.billed - item.collected),
        records: item.records,
      })),
    });
  } catch (error) {
    return next(error);
  }
};

module.exports = {
  getFees,
  createFeeRecord,
  updateFeeRecord,
  deleteFeeRecord,
  getFeeReport,
};
