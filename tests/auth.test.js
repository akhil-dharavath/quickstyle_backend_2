const request = require('supertest');
const express = require('express');
const authRoutes = require('../routes/authRoutes');
const responseHandler = require('../middlewares/responseHandler');
const { errorHandler } = require('../middlewares/errorHandler');

const app = express();
app.use(express.json());
app.use(responseHandler);
app.use('/api/auth', authRoutes);
app.use(errorHandler);

describe('Auth API Validation', () => {
  it('should reject invalid registration data and format response correctly', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({
        name: '',
        email: 'invalid-email',
        password: '123'
      });

    expect(res.statusCode).toEqual(400);
    expect(res.body.success).toBe(false);
    expect(res.body.error).toBeDefined();
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(res.body.error.message).toContain('email');
    expect(res.body.error.message).toContain('password');
  });

  it('should reject invalid login data', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({
        email: 'not-an-email'
      });

    expect(res.statusCode).toEqual(400);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });
});
