import { expect } from 'chai';
import sinon from 'sinon';
import pino from 'pino';
import request from 'supertest';
import { createApp } from '../../src/app.js';
import { createAuthService } from '../../src/services/authService.js';
import { AppError } from '../../src/utils/AppError.js';

const TOKEN = 'Secret_Token-'.padEnd(43, 'x');

describe('Share links (HTTP integration)', () => {
  let app;
  let shareService;
  let auth;
  let logs;

  beforeEach(() => {
    logs = '';
    const logger = pino({ level: 'trace' }, { write: (line) => { logs += line; } });
    const authService = createAuthService({ userRepository: {}, logger, jwtSecret: 'test' });
    shareService = {
      get: sinon.stub().resolves(null), create: sinon.stub().resolves({ token: TOKEN }), remove: sinon.stub().resolves(),
      getPublicNote: sinon.stub().resolves({ title: 'T', content: '', color: 'blue', tags: [], updatedAt: 'u' }),
    };
    app = createApp({ services: { authService, noteService: {}, userService: {}, shareService }, logger, clientOrigin: '*', rateLimitAuth: false });
    auth = `Bearer ${authService.signToken({ id: 7, email: 't@t.dev' })}`;
  });

  it('needs a login to see, create or stop a link', async () => {
    await request(app).get('/api/notes/1/share').expect(401);
    await request(app).post('/api/notes/1/share').expect(401);
    await request(app).delete('/api/notes/1/share').expect(401);
  });

  it('lets the owner create and stop a link', async () => {
    const res = await request(app).post('/api/notes/1/share').set('Authorization', auth).expect(200);
    expect(res.body.data.share.token).to.equal(TOKEN);
    await request(app).delete('/api/notes/1/share').set('Authorization', auth).expect(204);
    expect(shareService.remove.firstCall.args).to.deep.equal([7, 1]);
  });

  it('opens a shared note without a login, uncached and unindexed', async () => {
    const res = await request(app).get(`/api/shared/${TOKEN}`).expect(200);
    expect(res.headers['cache-control']).to.equal('no-store');
    expect(res.headers['x-robots-tag']).to.contain('noindex');
  });

  it('never writes the token to the logs', async () => {
    await request(app).get(`/api/shared/${TOKEN}`).expect(200);
    shareService.getPublicNote.rejects(AppError.notFound('gone'));
    await request(app).get(`/api/shared/${TOKEN}`).expect(404);
    await request(app).get(`/api/shared/${TOKEN}/extra`).expect(404);
    expect(logs).to.contain('/shared/[REDACTED]');
    expect(logs).to.not.contain(TOKEN);
  });
});
