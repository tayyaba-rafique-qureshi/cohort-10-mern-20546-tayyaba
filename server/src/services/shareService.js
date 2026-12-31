import { randomBytes } from 'node:crypto';
import { AppError } from '../utils/AppError.js';
import { sanitizeRichText } from '../utils/html.js';

/** 32 random bytes, so a link cannot be guessed. */
const createToken = () => randomBytes(32).toString('base64url');
const TOKEN_FORMAT = /^[A-Za-z0-9_-]{43}$/;

/** Public read-only links. Only the owner can create, see or stop a link. */
export const createShareService = ({ shareRepository, noteRepository, logger }) => {
  const assertOwner = async (userId, noteId) => {
    if (!await noteRepository.findById(userId, noteId)) throw AppError.notFound('Note not found');
  };

  return {
    async get(userId, noteId) {
      await assertOwner(userId, noteId);
      return shareRepository.findByNote(userId, noteId);
    },

    async create(userId, noteId) {
      await assertOwner(userId, noteId);
      const share = await shareRepository.create(userId, noteId, createToken());
      if (!share) throw AppError.notFound('Note not found');
      logger.info({ userId, noteId }, 'Note share link enabled');
      return share;
    },

    async remove(userId, noteId) {
      await assertOwner(userId, noteId);
      if (await shareRepository.delete(userId, noteId)) logger.info({ userId, noteId }, 'Note share link stopped');
    },

    async getPublicNote(token) {
      const note = TOKEN_FORMAT.test(token) ? await shareRepository.findNoteByToken(token) : null;
      if (!note) throw AppError.notFound('This link is no longer available');
      const { title, content, color, tags, updatedAt } = note;
      return { title, content: sanitizeRichText(content), color, tags, updatedAt };
    },
  };
};
