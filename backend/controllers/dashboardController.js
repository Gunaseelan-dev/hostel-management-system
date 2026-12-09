const Student = require('../models/Student');
const Room = require('../models/Room');
const Attendance = require('../models/Attendance');
const FeePayment = require('../models/FeePayment');

const getTodayISO = () => new Date().toISOString().slice(0, 10);

/**
 * GET /api/dashboard/stats
 * Aggregates real-time hostel statistics directly from MongoDB.
 */
const getDashboardStats = async (req, res, next) => {
  try {
    const todayDate = getTodayISO();

    const [
      totalStudents,
      activeStudents,
      allocatedStudents,
      roomAgg,
      feeAgg,
      feeMonthlyAgg,
      todayAttendanceAgg,
      overallAttendanceAgg,
      attendanceTrendAgg,
    ] = await Promise.all([
      Student.countDocuments(),
      Student.countDocuments({ status: 'active' }),
      Student.countDocuments({ room: { $ne: null } }),
      Room.aggregate([
        {
          $group: {
            _id: null,
            totalRooms: { $sum: 1 },
            availableRooms: { $sum: { $cond: [{ $eq: ['$status', 'available'] }, 1, 0] } },
            fullRooms: { $sum: { $cond: [{ $eq: ['$status', 'full'] }, 1, 0] } },
            maintenanceRooms: { $sum: { $cond: [{ $eq: ['$status', 'maintenance'] }, 1, 0] } },
            occupiedRooms: { $sum: { $cond: [{ $gt: ['$occupiedCount', 0] }, 1, 0] } },
            totalCapacity: { $sum: '$capacity' },
            totalOccupied: { $sum: '$occupiedCount' },
          },
        },
      ]),
      FeePayment.aggregate([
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
        {
          $group: {
            _id: { year: '$year', month: '$month' },
            billed: { $sum: '$amount' },
            collected: { $sum: '$paidAmount' },
          },
        },
        { $sort: { '_id.year': -1, '_id.month': -1 } },
        { $limit: 6 },
      ]),
      Attendance.aggregate([
        { $match: { date: todayDate } },
        {
          $group: {
            _id: '$status',
            count: { $sum: 1 },
          },
        },
      ]),
      Attendance.aggregate([
        {
          $group: {
            _id: null,
            totalRecords: { $sum: 1 },
            presentRecords: { $sum: { $cond: [{ $eq: ['$status', 'present'] }, 1, 0] } },
          },
        },
      ]),
      Attendance.aggregate([
        {
          $group: {
            _id: '$date',
            present: { $sum: { $cond: [{ $eq: ['$status', 'present'] }, 1, 0] } },
            absent: { $sum: { $cond: [{ $eq: ['$status', 'absent'] }, 1, 0] } },
            leave: { $sum: { $cond: [{ $eq: ['$status', 'leave'] }, 1, 0] } },
          },
        },
        { $sort: { _id: -1 } },
        { $limit: 7 },
      ]),
    ]);

    const roomStats = roomAgg[0] || {
      totalRooms: 0,
      availableRooms: 0,
      fullRooms: 0,
      maintenanceRooms: 0,
      occupiedRooms: 0,
      totalCapacity: 0,
      totalOccupied: 0,
    };

    const feeStats = feeAgg[0] || {
      totalBilled: 0,
      totalCollected: 0,
      paidCount: 0,
      partialCount: 0,
      pendingCount: 0,
    };

    const todayMap = { present: 0, absent: 0, leave: 0 };
    todayAttendanceAgg.forEach((item) => {
      todayMap[item._id] = item.count;
    });
    const todayTotal = todayMap.present + todayMap.absent + todayMap.leave;

    const overallAtt = overallAttendanceAgg[0] || { totalRecords: 0, presentRecords: 0 };
    const overallAttendanceRate =
      overallAtt.totalRecords > 0
        ? Math.round((overallAtt.presentRecords / overallAtt.totalRecords) * 1000) / 10
        : 0;

    return res.status(200).json({
      students: {
        total: totalStudents,
        active: activeStudents,
        allocated: allocatedStudents,
        unallocated: Math.max(0, totalStudents - allocatedStudents),
      },
      rooms: {
        total: roomStats.totalRooms,
        available: roomStats.availableRooms,
        full: roomStats.fullRooms,
        maintenance: roomStats.maintenanceRooms,
        occupiedRooms: roomStats.occupiedRooms,
        totalCapacity: roomStats.totalCapacity,
        totalOccupied: roomStats.totalOccupied,
        occupancyRate:
          roomStats.totalCapacity > 0
            ? Math.round((roomStats.totalOccupied / roomStats.totalCapacity) * 1000) / 10
            : 0,
      },
      fees: {
        totalBilled: feeStats.totalBilled,
        totalCollected: feeStats.totalCollected,
        totalPending: Math.max(0, feeStats.totalBilled - feeStats.totalCollected),
        paidCount: feeStats.paidCount,
        partialCount: feeStats.partialCount,
        pendingCount: feeStats.pendingCount,
        monthlyTrend: feeMonthlyAgg
          .slice()
          .reverse()
          .map((item) => ({
            label: `${String(item._id.month).padStart(2, '0')}/${item._id.year}`,
            billed: item.billed,
            collected: item.collected,
          })),
      },
      attendance: {
        todayDate,
        todayPresent: todayMap.present,
        todayAbsent: todayMap.absent,
        todayLeave: todayMap.leave,
        todayTotal,
        overallRate: overallAttendanceRate,
        recentTrend: attendanceTrendAgg
          .slice()
          .reverse()
          .map((item) => ({
            date: item._id,
            present: item.present,
            absent: item.absent,
            leave: item.leave,
          })),
      },
    });
  } catch (error) {
    return next(error);
  }
};

module.exports = { getDashboardStats };
