const Student = require('../models/Student');
const Room = require('../models/Room');
const User = require('../models/User');

/**
 * GET /api/students
 * List/search students with optional filters (search, department, status, roomAllocated).
 */
const getStudents = async (req, res, next) => {
  try {
    const { search, department, status, roomAllocated } = req.query;
    const filter = {};

    if (department) filter.department = new RegExp(department.trim(), 'i');
    if (status) filter.status = status;
    if (roomAllocated === 'true') filter.room = { $ne: null };
    if (roomAllocated === 'false') filter.room = null;

    if (search) {
      const regex = new RegExp(search.trim(), 'i');
      filter.$or = [
        { name: regex },
        { rollNumber: regex },
        { email: regex },
        { phone: regex },
        { department: regex },
      ];
    }

    const students = await Student.find(filter)
      .populate('room', 'roomNumber block floor type capacity occupiedCount monthlyFee')
      .sort({ createdAt: -1 });

    return res.status(200).json({ count: students.length, students });
  } catch (error) {
    return next(error);
  }
};

/**
 * GET /api/students/:id
 * View single student details.
 */
const getStudentById = async (req, res, next) => {
  try {
    const student = await Student.findById(req.params.id).populate(
      'room',
      'roomNumber block floor type capacity occupiedCount monthlyFee amenities'
    );
    if (!student) {
      return res.status(404).json({ message: 'Student not found' });
    }
    return res.status(200).json({ student });
  } catch (error) {
    return next(error);
  }
};

/**
 * POST /api/students
 * Create a new student record, optionally creating/linking a student User login.
 */
const createStudent = async (req, res, next) => {
  try {
    const {
      rollNumber,
      name,
      email,
      phone,
      department,
      year,
      guardianName,
      guardianPhone,
      address,
      admissionDate,
      password,
    } = req.body;

    const normalizedEmail = email.toLowerCase().trim();

    const student = await Student.create({
      rollNumber,
      name,
      email: normalizedEmail,
      phone,
      department,
      year,
      guardianName,
      guardianPhone,
      address,
      admissionDate,
    });

    // Link existing student user account or create one if password was supplied
    let user = await User.findOne({ email: normalizedEmail });
    if (!user && password) {
      user = await User.create({
        name,
        email: normalizedEmail,
        password,
        role: 'student',
        studentProfile: student._id,
      });
    } else if (user && user.role === 'student' && !user.studentProfile) {
      user.studentProfile = student._id;
      await user.save();
    }

    if (user && user.role === 'student') {
      student.user = user._id;
      await student.save();
    }

    return res.status(201).json({
      message: 'Student added successfully',
      student,
    });
  } catch (error) {
    return next(error);
  }
};

/**
 * PUT /api/students/:id
 * Update student profile fields.
 */
const updateStudent = async (req, res, next) => {
  try {
    const student = await Student.findById(req.params.id);
    if (!student) {
      return res.status(404).json({ message: 'Student not found' });
    }

    const allowedFields = [
      'rollNumber',
      'name',
      'email',
      'phone',
      'department',
      'year',
      'guardianName',
      'guardianPhone',
      'address',
      'status',
    ];

    allowedFields.forEach((field) => {
      if (req.body[field] !== undefined) {
        student[field] = req.body[field];
      }
    });

    await student.save();

    if (student.user && req.body.name) {
      await User.findByIdAndUpdate(student.user, { name: student.name });
    }

    const populated = await Student.findById(student._id).populate(
      'room',
      'roomNumber block floor type capacity occupiedCount monthlyFee'
    );

    return res.status(200).json({
      message: 'Student updated successfully',
      student: populated,
    });
  } catch (error) {
    return next(error);
  }
};

/**
 * DELETE /api/students/:id
 * Delete student record and free any allocated room seat.
 */
const deleteStudent = async (req, res, next) => {
  try {
    const student = await Student.findById(req.params.id);
    if (!student) {
      return res.status(404).json({ message: 'Student not found' });
    }

    if (student.room) {
      const room = await Room.findOneAndUpdate(
        { _id: student.room, occupiedCount: { $gt: 0 } },
        { $inc: { occupiedCount: -1 } },
        { new: true }
      );
      if (room) {
        room.syncAvailabilityStatus();
        await room.save();
      }
    }

    if (student.user) {
      await User.findByIdAndUpdate(student.user, { studentProfile: null });
    }

    await student.deleteOne();
    return res.status(200).json({ message: 'Student deleted successfully' });
  } catch (error) {
    return next(error);
  }
};

module.exports = {
  getStudents,
  getStudentById,
  createStudent,
  updateStudent,
  deleteStudent,
};
