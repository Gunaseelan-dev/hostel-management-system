const mongoose = require('mongoose');
const connectDB = require('./db');
const User = require('../models/User');
const Room = require('../models/Room');
const Student = require('../models/Student');
const Attendance = require('../models/Attendance');
const FeePayment = require('../models/FeePayment');

/**
 * Seeds initial Admin user and optional sample rooms/students for local development.
 * Uses environment variables for Admin credentials (never hardcode production secrets).
 */
const runSeed = async () => {
  await connectDB();

  const adminEmail = (process.env.SEED_ADMIN_EMAIL || 'admin@hostel.local').toLowerCase();
  const adminPassword = process.env.SEED_ADMIN_PASSWORD || 'ChangeMe123!';
  const adminName = process.env.SEED_ADMIN_NAME || 'Hostel Admin';

  let admin = await User.findOne({ email: adminEmail });
  if (!admin) {
    admin = await User.create({
      name: adminName,
      email: adminEmail,
      password: adminPassword,
      role: 'admin',
    });
    console.log(`Created admin user: ${admin.email}`);
  } else {
    console.log(`Admin user already exists: ${admin.email}`);
  }

  const roomCount = await Room.countDocuments();
  if (roomCount === 0) {
    const rooms = await Room.insertMany([
      {
        roomNumber: 'A-101',
        block: 'Block A',
        floor: 1,
        type: 'double',
        capacity: 2,
        occupiedCount: 1,
        monthlyFee: 4500,
        amenities: ['Wi-Fi', 'Study Table', 'Wardrobe'],
        status: 'available',
      },
      {
        roomNumber: 'A-102',
        block: 'Block A',
        floor: 1,
        type: 'triple',
        capacity: 3,
        occupiedCount: 0,
        monthlyFee: 3800,
        amenities: ['Wi-Fi', 'Fan', 'Study Table'],
        status: 'available',
      },
      {
        roomNumber: 'B-201',
        block: 'Block B',
        floor: 2,
        type: 'single',
        capacity: 1,
        occupiedCount: 0,
        monthlyFee: 6000,
        amenities: ['Wi-Fi', 'AC', 'Attached Bath'],
        status: 'available',
      },
    ]);

    const demoStudentEmail = 'student@hostel.local';
    const student = await Student.create({
      rollNumber: 'HMS2026001',
      name: 'Aarav Patel',
      email: demoStudentEmail,
      phone: '9876543210',
      department: 'Computer Science',
      year: 2,
      guardianName: 'Suresh Patel',
      guardianPhone: '9876501234',
      address: 'Pune, Maharashtra',
      room: rooms[0]._id,
    });

    const studentUser = await User.create({
      name: student.name,
      email: demoStudentEmail,
      password: process.env.SEED_STUDENT_PASSWORD || 'Student123!',
      role: 'student',
      studentProfile: student._id,
    });

    student.user = studentUser._id;
    await student.save();

    const today = new Date().toISOString().slice(0, 10);
    await Attendance.create({
      student: student._id,
      date: today,
      status: 'present',
      remarks: 'Morning roll call',
      markedBy: admin._id,
    });

    const now = new Date();
    await FeePayment.create({
      student: student._id,
      month: now.getMonth() + 1,
      year: now.getFullYear(),
      amount: 4500,
      paidAmount: 4500,
      dueDate: new Date(now.getFullYear(), now.getMonth(), 10),
      paymentMethod: 'upi',
      transactionId: 'UPI-SEED-001',
      recordedBy: admin._id,
    });

    console.log('Seeded sample rooms, demo student (student@hostel.local), attendance, and fee record.');
  }

  await mongoose.connection.close();
  console.log('Seed completed.');
};

runSeed().catch((err) => {
  console.error('Seed error:', err);
  process.exit(1);
});
