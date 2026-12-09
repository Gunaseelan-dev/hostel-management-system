const request = require('supertest');
const app = require('../app');

const setupAdminAndStudent = async () => {
  const adminRes = await request(app).post('/api/auth/bootstrap-admin').send({
    name: 'Hostel Admin',
    email: 'admin@hostel.com',
    password: 'AdminPassword123',
  });
  const adminToken = adminRes.body.token;

  const roomRes = await request(app)
    .post('/api/rooms')
    .set('Authorization', `Bearer ${adminToken}`)
    .send({
      roomNumber: 'B-201',
      block: 'Block B',
      floor: 2,
      type: 'double',
      capacity: 2,
      monthlyFee: 4500,
    });

  const studentRes = await request(app)
    .post('/api/students')
    .set('Authorization', `Bearer ${adminToken}`)
    .send({
      rollNumber: 'ECE202601',
      name: 'Priya Nair',
      email: 'priya@student.com',
      phone: '9876543211',
      department: 'Electronics',
      year: 3,
      password: 'StudentPassword1',
    });

  await request(app)
    .post('/api/rooms/allocate')
    .set('Authorization', `Bearer ${adminToken}`)
    .send({
      studentId: studentRes.body.student._id,
      roomId: roomRes.body.room._id,
    });

  const studentLogin = await request(app).post('/api/auth/login').send({
    email: 'priya@student.com',
    password: 'StudentPassword1',
  });

  return {
    adminToken,
    studentToken: studentLogin.body.token,
    studentId: studentRes.body.student._id,
    roomId: roomRes.body.room._id,
  };
};

describe('Attendance, Fees, Dashboard & Student Portal APIs', () => {
  test('Attendance marking upserts cleanly and generates aggregated report', async () => {
    const { adminToken, studentId } = await setupAdminAndStudent();
    const today = new Date().toISOString().slice(0, 10);

    const mark1 = await request(app)
      .post('/api/attendance/mark')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        date: today,
        records: [{ studentId, status: 'absent', remarks: 'Sick' }],
      });
    expect(mark1.statusCode).toBe(200);

    // Upsert same date to present
    const mark2 = await request(app)
      .post('/api/attendance/mark')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        date: today,
        records: [{ studentId, status: 'present', remarks: 'Attended' }],
      });
    expect(mark2.statusCode).toBe(200);

    const daily = await request(app)
      .get(`/api/attendance?date=${today}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(daily.statusCode).toBe(200);
    expect(daily.body.count).toBe(1);
    expect(daily.body.records[0].status).toBe('present');

    const report = await request(app)
      .get('/api/attendance/report')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(report.statusCode).toBe(200);
    expect(report.body.report[0].presentCount).toBe(1);
    expect(report.body.report[0].attendancePercentage).toBe(100);
  });

  test('Fee management tracks pending, partial, and paid statuses and generates report', async () => {
    const { adminToken, studentId } = await setupAdminAndStudent();

    const createFee = await request(app)
      .post('/api/fees')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        studentId,
        month: 5,
        year: 2026,
        amount: 4500,
        paidAmount: 2000,
        dueDate: '2026-05-10',
        paymentMethod: 'upi',
      });
    expect(createFee.statusCode).toBe(201);
    expect(createFee.body.fee.status).toBe('partial');

    const feeId = createFee.body.fee._id;
    const payBalance = await request(app)
      .put(`/api/fees/${feeId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        paidAmount: 4500,
        transactionId: 'TXN998877',
      });
    expect(payBalance.statusCode).toBe(200);
    expect(payBalance.body.fee.status).toBe('paid');

    const feeReport = await request(app)
      .get('/api/fees/report')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(feeReport.statusCode).toBe(200);
    expect(feeReport.body.summary.totalBilled).toBe(4500);
    expect(feeReport.body.summary.totalCollected).toBe(4500);
    expect(feeReport.body.summary.totalPending).toBe(0);
  });

  test('Dashboard stats and Student Portal return accurate database-driven views', async () => {
    const { adminToken, studentToken, studentId } = await setupAdminAndStudent();
    const today = new Date().toISOString().slice(0, 10);

    await request(app)
      .post('/api/attendance/mark')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ date: today, records: [{ studentId, status: 'present' }] });

    await request(app)
      .post('/api/fees')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        studentId,
        month: 6,
        year: 2026,
        amount: 4500,
        paidAmount: 0,
        dueDate: '2026-06-10',
      });

    // Admin dashboard check
    const dashRes = await request(app)
      .get('/api/dashboard/stats')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(dashRes.statusCode).toBe(200);
    expect(dashRes.body.students.total).toBe(1);
    expect(dashRes.body.rooms.totalOccupied).toBe(1);
    expect(dashRes.body.fees.totalPending).toBe(4500);
    expect(dashRes.body.attendance.todayPresent).toBe(1);

    // Student cannot access admin dashboard
    const forbiddenDash = await request(app)
      .get('/api/dashboard/stats')
      .set('Authorization', `Bearer ${studentToken}`);
    expect(forbiddenDash.statusCode).toBe(403);

    // Student portal profile, attendance, and fees
    const myProfile = await request(app)
      .get('/api/portal/me')
      .set('Authorization', `Bearer ${studentToken}`);
    expect(myProfile.statusCode).toBe(200);
    expect(myProfile.body.student.rollNumber).toBe('ECE202601');
    expect(myProfile.body.student.room.roomNumber).toBe('B-201');

    const myAttendance = await request(app)
      .get('/api/portal/attendance')
      .set('Authorization', `Bearer ${studentToken}`);
    expect(myAttendance.statusCode).toBe(200);
    expect(myAttendance.body.summary.present).toBe(1);

    const myFees = await request(app)
      .get('/api/portal/fees')
      .set('Authorization', `Bearer ${studentToken}`);
    expect(myFees.statusCode).toBe(200);
    expect(myFees.body.summary.totalPending).toBe(4500);
  });
});
