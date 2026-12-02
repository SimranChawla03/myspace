// @vitest-environment node
import { describe, it, expect } from 'vitest';
import request from 'supertest';
import app from './app';

describe('MySpace API Security & Health', () => {
  it('GET /api/health returns 200 ok', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
    expect(res.body.service).toContain('MySpace');
  });

  it('rejects unauthenticated access to protected routes', async () => {
    const res = await request(app).get('/api/tasks');
    expect(res.status).toBe(401);
  });

  it('rejects invalid login input with 400 validation error', async () => {
    const res = await request(app).post('/api/auth/login').send({ email: 'not-an-email' });
    expect(res.status).toBe(400);
    expect(res.body.error).toBe('Validation failed');
  });
});
