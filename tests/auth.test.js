const request = require('supertest');
const app = require('../src/app');
const axios = require('axios');

jest.mock('axios');

describe('Auth Endpoints', () => {
  let csrfToken;
  let cookies;

  beforeEach(async () => {
    // Get CSRF Token and Cookies
    const res = await request(app).get('/api/auth/csrf-token');
    csrfToken = res.body.csrfToken;
    cookies = res.headers['set-cookie'];
  });

  it('should register a new user', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .set('Cookie', cookies)
      .set('CSRF-Token', csrfToken)
      .send({
        username: 'testuser',
        password: 'CorrectHorseBatteryStaple123!',
      });
    
    expect(res.statusCode).toEqual(201);
    expect(res.body).toHaveProperty('success', true);
  });

  it('should not register user with weak password', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .set('Cookie', cookies)
      .set('CSRF-Token', csrfToken)
      .send({
        username: 'weakuser',
        password: '123',
      });
    
    expect(res.statusCode).toEqual(400);
    expect(res.body.message).toContain('weak');
  });

  it('should login with valid credentials and turnstile', async () => {
    // Register first
    await request(app)
      .post('/api/auth/register')
      .set('Cookie', cookies)
      .set('CSRF-Token', csrfToken)
      .send({
        username: 'loginuser',
        password: 'CorrectHorseBatteryStaple123!',
      });

    // Mock Turnstile success
    axios.post.mockResolvedValue({ data: { success: true } });

    const res = await request(app)
      .post('/api/auth/login')
      .set('Cookie', cookies)
      .set('CSRF-Token', csrfToken)
      .send({
        username: 'loginuser',
        password: 'CorrectHorseBatteryStaple123!',
        'cf-turnstile-response': 'valid-token',
      });

    expect(res.statusCode).toEqual(200);
    expect(res.body).toHaveProperty('success', true);
    expect(res.headers['set-cookie']).toBeDefined();
  });

  it('should fail login with invalid turnstile', async () => {
    // Mock Turnstile failure
    axios.post.mockResolvedValue({ data: { success: false, 'error-codes': ['invalid-input-response'] } });

    const res = await request(app)
      .post('/api/auth/login')
      .set('Cookie', cookies)
      .set('CSRF-Token', csrfToken)
      .send({
        username: 'loginuser',
        password: 'CorrectHorseBatteryStaple123!',
        'cf-turnstile-response': 'invalid-token',
      });

    expect(res.statusCode).toEqual(403);
    expect(res.body).toHaveProperty('success', false);
  });
});
