const request = require('supertest');
const app = require('../app');

const createAdminAndGetToken = async () => {
  const res = await request(app).post('/api/auth/bootstrap-admin').send({
    name: 'Hostel Admin',
    email: 'admin@hostel.com',
    password: 'AdminPassword123',
  });
  return res.body.token;
};

describe('Student & Room Management API', () => {
  test('Admin can create, search, update, and delete students', async () => {
    const token = await createAdminAndGetToken();

    const createRes = await request(app)
      .post('/api/students')
      .set('Authorization', `Bearer ${token}`)
      .send({
        rollNumber: 'CS202601',
        name: 'Rohan Sharma',
        email: 'rohan@student.com',
        phone: '9876543210',
        department: 'Computer Science',
        year: 2,
        guardianName: 'Rajesh Sharma',
        guardianPhone: '9876500000',
      });

    expect(createRes.statusCode).toBe(201);
    const studentId = createRes.body.student._id;

    const searchRes = await request(app)
      .get('/api/students?search=Rohan')
      .set('Authorization', `Bearer ${token}`);
    expect(searchRes.statusCode).toBe(200);
    expect(searchRes.body.count).toBe(1);

    const updateRes = await request(app)
      .put(`/api/students/${studentId}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ phone: '9999999999', year: 3 });
    expect(updateRes.statusCode).toBe(200);
    expect(updateRes.body.student.phone).toBe('9999999999');
    expect(updateRes.body.student.year).toBe(3);

    const deleteRes = await request(app)
      .delete(`/api/students/${studentId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(deleteRes.statusCode).toBe(200);
  });

  test('Room allocation enforces capacity, updates occupancy on transfer, and frees seat on delete', async () => {
    const token = await createAdminAndGetToken();

    const room1Res = await request(app)
      .post('/api/rooms')
      .set('Authorization', `Bearer ${token}`)
      .send({
        roomNumber: 'A-101',
        block: 'Block A',
        floor: 1,
        type: 'single',
        capacity: 1,
        monthlyFee: 5000,
      });
    expect(room1Res.statusCode).toBe(201);
    const room1Id = room1Res.body.room._id;

    const room2Res = await request(app)
      .post('/api/rooms')
      .set('Authorization', `Bearer ${token}`)
      .send({
        roomNumber: 'A-102',
        block: 'Block A',
        floor: 1,
        type: 'double',
        capacity: 2,
        monthlyFee: 4000,
      });
    expect(room2Res.statusCode).toBe(201);
    const room2Id = room2Res.body.room._id;

    const s1 = await request(app)
      .post('/api/students')
      .set('Authorization', `Bearer ${token}`)
      .send({
        rollNumber: 'CS01',
        name: 'Student One',
        email: 's1@student.com',
        phone: '1111111111',
        department: 'CSE',
        year: 1,
      });

    const s2 = await request(app)
      .post('/api/students')
      .set('Authorization', `Bearer ${token}`)
      .send({
        rollNumber: 'CS02',
        name: 'Student Two',
        email: 's2@student.com',
        phone: '2222222222',
        department: 'ECE',
        year: 1,
      });

    const s1Id = s1.body.student._id;
    const s2Id = s2.body.student._id;

    // Allocate s1 to room1 (capacity 1)
    const alloc1 = await request(app)
      .post('/api/rooms/allocate')
      .set('Authorization', `Bearer ${token}`)
      .send({ studentId: s1Id, roomId: room1Id });
    expect(alloc1.statusCode).toBe(200);
    expect(alloc1.body.room.occupiedCount).toBe(1);
    expect(alloc1.body.room.status).toBe('full');

    // Attempt to over-allocate room1
    const overAlloc = await request(app)
      .post('/api/rooms/allocate')
      .set('Authorization', `Bearer ${token}`)
      .send({ studentId: s2Id, roomId: room1Id });
    expect(overAlloc.statusCode).toBe(400);
    expect(overAlloc.body.message).toMatch(/full capacity/i);

    // Cannot delete occupied room
    const delOccupied = await request(app)
      .delete(`/api/rooms/${room1Id}`)
      .set('Authorization', `Bearer ${token}`);
    expect(delOccupied.statusCode).toBe(400);

    // Transfer s1 from room1 to room2
    const transfer = await request(app)
      .post('/api/rooms/allocate')
      .set('Authorization', `Bearer ${token}`)
      .send({ studentId: s1Id, roomId: room2Id });
    expect(transfer.statusCode).toBe(200);

    const room1Check = await request(app)
      .get(`/api/rooms/${room1Id}`)
      .set('Authorization', `Bearer ${token}`);
    expect(room1Check.body.room.occupiedCount).toBe(0);
    expect(room1Check.body.room.status).toBe('available');

    // Deleting allocated student frees room2 seat
    const delS1 = await request(app)
      .delete(`/api/students/${s1Id}`)
      .set('Authorization', `Bearer ${token}`);
    expect(delS1.statusCode).toBe(200);

    const room2Check = await request(app)
      .get(`/api/rooms/${room2Id}`)
      .set('Authorization', `Bearer ${token}`);
    expect(room2Check.body.room.occupiedCount).toBe(0);
    expect(room2Check.body.room.status).toBe('available');
  });

  test('Student role cannot access admin room or student management endpoints', async () => {
    const reg = await request(app).post('/api/auth/register').send({
      name: 'Regular Student',
      email: 'regular@student.com',
      password: 'password123',
    });

    const roomsRes = await request(app)
      .get('/api/rooms')
      .set('Authorization', `Bearer ${reg.body.token}`);
    expect(roomsRes.statusCode).toBe(403);

    const studentsRes = await request(app)
      .get('/api/students')
      .set('Authorization', `Bearer ${reg.body.token}`);
    expect(studentsRes.statusCode).toBe(403);
  });
});
