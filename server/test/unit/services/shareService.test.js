import { expect } from 'chai';
import sinon from 'sinon';
import { createShareService } from '../../../src/services/shareService.js';
import { createShareRepository } from '../../../src/repositories/shareRepository.js';
import { silentLogger, sampleNote } from '../../helpers.js';

const TOKEN = 'a'.repeat(43);

describe('sharing', () => {
  describe('shareService', () => {
    let shares;
    let notes;
    let service;
    beforeEach(() => {
      shares = { findByNote: sinon.stub().resolves(null), create: sinon.stub().callsFake(async (_u, _n, token) => ({ token })), delete: sinon.stub().resolves(true), findNoteByToken: sinon.stub().resolves(null) };
      notes = { findById: sinon.stub().resolves(sampleNote()) };
      service = createShareService({ shareRepository: shares, noteRepository: notes, logger: silentLogger() });
    });

    it('creates a long, unique token for the owner', async () => {
      const first = await service.create(7, 1);
      const second = await service.create(7, 1);
      expect(first.token).to.match(/^[A-Za-z0-9_-]{43}$/);
      expect(first.token).to.not.equal(second.token);
    });

    it('refuses to show, create or stop a link for a note the user does not own', async () => {
      notes.findById.resolves(null);
      for (const action of ['get', 'create', 'remove']) {
        const err = await service[action](8, 1).catch((e) => e);
        expect(err.statusCode).to.equal(404);
      }
      expect(shares.create.called || shares.delete.called || shares.findByNote.called).to.equal(false);
    });

    it('returns only public fields, with sanitised content', async () => {
      shares.findNoteByToken.resolves({ ...sampleNote({ content: '<p>Hi</p><script>x()</script>' }), email: 'a@b.c' });
      const note = await service.getPublicNote(TOKEN);
      expect(note).to.have.all.keys('title', 'content', 'color', 'tags', 'updatedAt');
      expect(note.content).to.equal('<p>Hi</p>');
    });

    it('gives the same 404 for unknown and malformed tokens', async () => {
      const unknown = await service.getPublicNote(TOKEN).catch((e) => e);
      const malformed = await service.getPublicNote('nope').catch((e) => e);
      expect([unknown.statusCode, malformed.statusCode]).to.deep.equal([404, 404]);
      expect(unknown.message).to.equal(malformed.message);
      expect(shares.findNoteByToken.calledOnce).to.equal(true);
    });
  });

  describe('shareRepository', () => {
    let db;
    let repo;
    beforeEach(() => {
      db = { execute: sinon.stub() };
      repo = createShareRepository({ db });
    });

    it('scopes every owner query to the user', async () => {
      db.execute.resolves([[{ token: TOKEN, created_at: 'c' }]]);
      expect(await repo.create(7, 1, TOKEN)).to.deep.equal({ token: TOKEN, createdAt: 'c' });
      db.execute.resolves([{ affectedRows: 1 }]);
      expect(await repo.delete(7, 1)).to.equal(true);
      db.execute.getCalls().forEach(({ args: [sql, params] }) => {
        expect(sql).to.contain('user_id = :userId');
        expect(params).to.include({ userId: 7, noteId: 1 });
      });
    });

    it('maps a shared note without its owner or id', async () => {
      db.execute.resolves([[{ id: 1, user_id: 7, title: 'T', content: '', color: 'blue', updated_at: 'u', tags: 'a,b' }]]);
      expect(await repo.findNoteByToken(TOKEN)).to.deep.equal({ title: 'T', content: '', color: 'blue', tags: ['a', 'b'], updatedAt: 'u' });
      db.execute.resolves([[]]);
      expect(await repo.findNoteByToken(TOKEN)).to.equal(null);
    });
  });
});
