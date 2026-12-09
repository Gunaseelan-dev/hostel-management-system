const request = require('supertest');
const app = require('../app');
const User = require('../models/User');

describe('Auth & Health API', () => {
  test('GET /api/health returns service status and database state', async () => {
    const res = await request(app).get('/api/health');
    expect(res.statusCode).toBe(200);
    expect(res.body.status).toBe('ok');
    expect(res.body.database).toBe('connected');
  });

  test('POST /api/auth/register creates a student user with hashed password and ignores role override', async () => {
    const res = await request(app).post('/api/auth/register').send({
      name: 'Alice Student',
      email: 'alice@example.com',
      password: 'password123',
      role: 'admin',
    });

    expect(res.statusCode).toBe(201);
    expect(res.body.token).toBeDefined();
    expect(res.body.user.role).toBe('student');
    expect(res.body.user.password).toBeUndefined();

    const dbUser = await User.findOne({ email: 'alice@example.com' }).select('+password');
    expect(dbUser.password).not.toBe('password123');
    expect(await dbUser.comparePassword('password123')).toBe(true);
  });

  test('POST /api/auth/bootstrap-admin creates first admin and blocks subsequent public bootstrap', async () => {
    const first = await request(app).post('/api/auth/bootstrap-admin').send({
      name: 'Main Admin',
      email: 'admin@example.com',
      password: 'adminPassword1',
    });

    expect(first.statusCode).toBe(201);
    expect(first.body.user.role).toBe('admin');

    const second = await request(app).post('/api/auth/bootstrap-admin').send({
      name: 'Rogue Admin',
      email: 'rogue@example.com',
      password: 'adminPassword2',
    });

    expect(second.statusCode).toBe(403);
  });

  test('POST /api/auth/login validates credentials and returns JWT', async () => {
    await request(app).post('/api/auth/register').send({
      name: 'Bob Student',
      email: 'bob@example.com',
      password: 'secret123',
    });

    const badLogin = await request(app).post('/api/auth/login').send({
      email: 'bob@example.com',
      password: 'wrongpassword',
    });
    expect(badLogin.statusCode).toBe(401);

    const goodLogin = await request(app).post('/api/auth/login').send({
      email: 'bob@example.com',
      password: 'secret123',
    });
    expect(goodLogin.statusCode).toBe(200);
    expect(goodLogin.body.token).toBeDefined();
    expect(goodLogin.body.user.email).toBe('bob@example.com');
  });

  test('GET /api/auth/me requires valid JWT and RBAC blocks student from admin route', async () => {
    const unauth = await request(app).get('/api/auth/me');
    expect(unauth.statusCode).toBe(401);

    const reg = await request(app).post('/api/auth/register').send({
      name: 'Carol Student',
      email: 'carol@example.com',
      password: 'password123',
    });

    const meRes = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${reg.body.token}`);
    expect(meRes.statusCode).toBe(200);
    expect(meRes.body.user.email).toBe('carol@example.com');

    const adminOnlyRes = await request(app)
      .post('/api/auth/admins')
      .set('Authorization', `Bearer ${reg.body.token}`)
      .send({
        name: 'Another Admin',
        email: 'admin2@example.com',
        password: 'password123',
      });
    expect(adminOnlyRes.statusCode).toBe(403);
  });

  test('PUT /api/auth/password updates password after verifying current password', async () => {
    const reg = await request(app).post('/api/auth/register').send({
      name: 'Dan Student',
      email: 'dan@example.com',
      password: 'oldPassword1',
    });

    const failUpdate = await request(app)
      .put('/api/auth/password')
      .set('Authorization', `Bearer ${reg.body.token}`)
      .send({
        currentPassword: 'wrongPassword',
        newPassword: 'newPassword1',
      });
    expect(failUpdate.statusCode).toBe(400);

    const okUpdate = await request(app)
      .put('/api/auth/password')
      .set('Authorization', `Bearer ${reg.body.token}`)
      .send({
        currentPassword: 'oldPassword1',
        newPassword: 'newPassword1',
      });
    expect(okUpdate.statusCode).toBe(200);

    const relogin = await request(app).post('/api/auth/login').send({
      email: 'dan@example.com',
      password: 'newPassword1',
    });
    expect(relogin.statusCode).toBe(200);
  });
});
